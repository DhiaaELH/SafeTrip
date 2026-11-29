// Extra safety features that run alongside the trip engine (lib/tracking.js):
// crash detection, low battery, weather alerts, driving fatigue, danger zones nearby,
// taxi plate photo, and the global SOS triggers (shake, volume button, home-screen
// shortcut), volunteer location updates, and tracking with the app closed.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Vibration } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { get, post } from './api';
import { useAuth } from './auth';
import { distance } from './geo';
import { useI18n } from './i18n';
import { IN_EXPO_GO, QuickActions, VolumeManager } from './native';
import { showLocalNotification } from './notify';
import { usePrefs } from './prefs';
import { say } from './speak';
import { useTrip } from './tracking';
import { startBackgroundTracking, stopBackgroundTracking } from './background';

const ExtrasContext = createContext({});

const CRASH_G = { velo: 3.5, voiture: 4 }; // violent impact threshold (in g)
const SHAKE_G = 2.7;
const FATIGUE_MS = 2 * 3600e3;
const ZONE_WARN_M = 150;

export function TripExtrasProvider({ children }) {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { prefs } = usePrefs();
  const { live, lastPos, report } = useTrip();
  const trip = live?.trip;
  const tripId = trip?.id;
  const opts = trip?.options || {};

  const [weather, setWeather] = useState(null);
  const [fatigue, setFatigue] = useState(false);
  const [zones, setZones] = useState([]);
  const [zoneWarn, setZoneWarn] = useState(null);
  const [batteryLow, setBatteryLow] = useState(false);
  const [needPlate, setNeedPlate] = useState(false);
  const breakAt = useRef(null);
  const liveRef = useRef(live);
  liveRef.current = live;
  const warned = useRef(new Set());
  const tRef = useRef(t);
  tRef.current = t;

  // New trip: reset the per-trip state.
  useEffect(() => {
    setWeather(null);
    setFatigue(false);
    setZoneWarn(null);
    setBatteryLow(false);
    warned.current = new Set();
    breakAt.current = trip?.started_at || null;
    setNeedPlate(!!(tripId && opts.plate && !(live?.media || []).some((m) => m.kind === 'plaque')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId]);

  // ---- Crash detection (accelerometer, app open) ----
  useEffect(() => {
    if (!tripId || !opts.crash) return undefined;
    const limit = CRASH_G[trip.mode] || 4;
    let lastHit = 0;
    Accelerometer.setUpdateInterval(50);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const g = Math.sqrt(x * x + y * y + z * z); // in g (1 = at rest)
      const now = Date.now();
      if (g > limit && now - lastHit > 60e3) {
        lastHit = now;
        report?.('ACCIDENT', Math.round(g * 10) / 10);
      }
    });
    return () => sub.remove();
  }, [tripId, opts.crash, trip?.mode, report]);

  // ---- Low battery (< 15 %): contacts get the last position once ----
  useEffect(() => {
    if (!tripId) return undefined;
    const check = async () => {
      const level = await Battery.getBatteryLevelAsync().catch(() => -1);
      if (level >= 0 && level < 0.15 && !batteryLow) {
        setBatteryLow(true);
        post(`/trips/${tripId}/battery`, { level }).catch(() => {});
      }
    };
    check();
    const sub = Battery.addBatteryLevelListener(() => check());
    return () => sub.remove();
  }, [tripId, batteryLow]);

  // ---- Weather alerts along the way (every 15 min) ----
  useEffect(() => {
    if (!tripId) return undefined;
    const load = () => {
      const p = lastPos || trip.start;
      if (!p) return;
      get(`/geo/weather?lat=${p.lat}&lng=${p.lng}`).then(setWeather).catch(() => {});
    };
    load();
    const timer = setInterval(load, 15 * 60e3);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId]);

  // ---- Driving fatigue: after 2 h at the wheel, suggest a break ----
  useEffect(() => {
    if (!tripId || trip.mode !== 'voiture') return undefined;
    const timer = setInterval(() => {
      if (!fatigue && breakAt.current && Date.now() - breakAt.current > FATIGUE_MS) {
        setFatigue(true);
        showLocalNotification(tRef.current.fatigueTitle, tRef.current.fatigueSub, { screen: '/trip' });
        if (prefs.speakAlerts) say(tRef.current.fatigueSub, lang);
      }
    }, 60e3);
    return () => clearInterval(timer);
  }, [tripId, trip?.mode, fatigue, prefs.speakAlerts, lang]);

  // ---- Danger zones near the route ----
  useEffect(() => {
    if (!tripId || !user) return;
    const p = trip.start || lastPos;
    if (!p) return;
    get(`/zones?lat=${p.lat}&lng=${p.lng}`).then((r) => setZones(r.zones)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, user]);
  useEffect(() => {
    if (!lastPos || !zones.length) return;
    const z = zones.find((x) => !warned.current.has(x.id) && distance(lastPos, x) < ZONE_WARN_M);
    if (z) {
      warned.current.add(z.id);
      setZoneWarn(z);
      Vibration.vibrate([0, 300, 150, 300]);
      if (prefs.speakAlerts) say(tRef.current.zoneNear(tRef.current.zoneTypes[z.type]), lang);
    }
  }, [lastPos, zones, prefs.speakAlerts, lang]);

  // ---- Shake the phone 3 times = SOS (app open) ----
  useEffect(() => {
    if (!prefs.shakeSos || !user) return undefined;
    const hits = [];
    Accelerometer.setUpdateInterval(50); // same rate as crash detection (one shared sensor setting)
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      if (Math.sqrt(x * x + y * y + z * z) < SHAKE_G) return;
      const now = Date.now();
      if (hits.length && now - hits[hits.length - 1] < 250) return; // same shake
      hits.push(now);
      while (hits.length && now - hits[0] > 2000) hits.shift();
      if (hits.length >= 3) {
        hits.length = 0;
        router.push(liveRef.current ? '/trip/sos' : '/urgence/numeros');
      }
    });
    return () => sub.remove();
  }, [prefs.shakeSos, user]);

  // ---- 5 presses on the volume button = SOS (installed app only) ----
  useEffect(() => {
    if (!prefs.volumeSos || !user || !VolumeManager) return undefined;
    const presses = [];
    const sub = VolumeManager.addVolumeListener(() => {
      const now = Date.now();
      presses.push(now);
      while (presses.length && now - presses[0] > 3000) presses.shift();
      if (presses.length >= 5) {
        presses.length = 0;
        router.push(liveRef.current ? '/trip/sos' : '/urgence/numeros');
      }
    });
    return () => sub?.remove?.();
  }, [prefs.volumeSos, user]);

  // ---- SOS shortcut on the app icon (installed app only) ----
  useEffect(() => {
    if (!QuickActions) return undefined;
    if (!prefs.quickSos) {
      QuickActions.setItems([]).catch(() => {});
      return undefined;
    }
    QuickActions.setItems([
      { id: 'sos', title: 'SOS', subtitle: 'SafeTrip', icon: 'symbol:exclamationmark.triangle.fill', params: { href: '/trip/sos' } },
      { id: 'urgence', title: tRef.current.emergency, icon: 'symbol:cross.case.fill', params: { href: '/urgence' } },
    ]).catch(() => {});
    const open = (a) => a?.params?.href && router.push(a.id === 'sos' && !liveRef.current ? '/urgence/numeros' : a.params.href);
    if (QuickActions.initial) setTimeout(() => open(QuickActions.initial), 800);
    const sub = QuickActions.addListener(open);
    return () => sub?.remove?.();
  }, [prefs.quickSos]);

  // ---- Volunteer first-aider: share position every 5 min while the app is open ----
  useEffect(() => {
    if (!user?.is_volunteer) return undefined;
    const send = async () => {
      if (AppState.currentState !== 'active') return;
      const l = await Location.getLastKnownPositionAsync().catch(() => null);
      if (l) post('/me/volunteer/location', { lat: l.coords.latitude, lng: l.coords.longitude }).catch(() => {});
    };
    send();
    const timer = setInterval(send, 5 * 60e3);
    return () => clearInterval(timer);
  }, [user?.is_volunteer]);

  // ---- Tracking with the app closed (installed app only) ----
  useEffect(() => {
    if (IN_EXPO_GO || !prefs.bgTracking || !tripId) return undefined;
    startBackgroundTracking(tripId).catch(() => {});
    return () => {
      stopBackgroundTracking().catch(() => {});
    };
  }, [prefs.bgTracking, tripId]);

  const value = useMemo(
    () => ({
      weather,
      fatigue,
      tookBreak: () => {
        breakAt.current = Date.now();
        setFatigue(false);
      },
      zones,
      zoneWarn,
      dismissZone: () => setZoneWarn(null),
      addZone: (z) => setZones((zs) => [z, ...zs]),
      batteryLow,
      needPlate,
      setNeedPlate,
    }),
    [weather, fatigue, zones, zoneWarn, batteryLow, needPlate],
  );

  return <ExtrasContext.Provider value={value}>{children}</ExtrasContext.Provider>;
}

export const useTripExtras = () => useContext(ExtrasContext);
