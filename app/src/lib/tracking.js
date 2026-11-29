// The active trip: GPS tracking, publishing the position, anomaly detection,
// "Are you safe?" checks, SOS. Lives at the app root so it keeps running while
// the user moves between screens.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import * as Location from 'expo-location';
import * as Battery from 'expo-battery';
import * as SecureStore from 'expo-secure-store';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { get, post } from './api';
import { useAuth } from './auth';
import { createDetector, DEFAULT_RULES } from './detector';
import { pointAlong } from './geo';
import { navigate, showLocalNotification } from './notify';
import { useI18n } from './i18n';
import { usePrefs } from './prefs';
import { say } from './speak';

const TripContext = createContext(null);
const KEEP_AWAKE_TAG = 'safetrip-trip';

export function TripProvider({ children }) {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { prefs } = usePrefs();
  const [live, setLive] = useState(null); // server liveView of my running trip
  const [queued, setQueued] = useState(0); // positions waiting to be sent (offline)
  const queueRef = useRef([]);
  const speakRef = useRef({});
  speakRef.current = { on: prefs.speakAlerts, lang };
  const [lastPos, setLastPos] = useState(null);
  const [online, setOnline] = useState(true);
  const [weakGps, setWeakGps] = useState(false);
  const [demo, setDemoState] = useState(false);
  const [lastEnded, setLastEnded] = useState(null);
  const [simulating, setSimulating] = useState(false); // test mode: fake movement along the route
  const simRef = useRef(false);
  const simProgress = useRef({ route: null, meters: 0 });

  const liveRef = useRef(null);
  const posRef = useRef(null);
  const detectorRef = useRef(null);
  const busyRef = useRef(false); // an anomaly request is in flight
  const checkOpenRef = useRef(false);
  const batteryRef = useRef(null);
  const lastSentRef = useRef(0);
  const arrivePendingRef = useRef(false); // arrived while offline: retry ending on the next position
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    liveRef.current = live;
  }, [live]);

  useEffect(() => {
    SecureStore.getItemAsync('demo').then((v) => setDemoState(v === '1')).catch(() => {});
  }, []);
  const setDemo = (v) => {
    setDemoState(v);
    SecureStore.setItemAsync('demo', v ? '1' : '0').catch(() => {});
  };

  const active = live?.trip?.status === 'EN_COURS' ? live : null;
  const tripId = active?.trip.id;

  // Merge the safety state the server sends back.
  const applyServerState = useCallback((s) => {
    setLive((prev) => {
      if (!prev) return prev;
      const trip = {
        ...prev.trip,
        ...(s.safety ? { safety: s.safety } : {}),
        ...(s.eta ? { eta: s.eta } : {}),
        ...(s.ping !== undefined ? { ping: s.ping } : {}),
        ...(s.reassured_at !== undefined ? { reassured_at: s.reassured_at } : {}),
        ...(s.route ? { route: s.route, distance_m: s.distance_m } : {}),
      };
      return { ...prev, trip, anomaly: s.anomaly ?? null, alerts: s.alerts ?? prev.alerts, ...(s.trail ? { trail: s.trail } : {}) };
    });
    if (s.anomaly && !checkOpenRef.current) openCheck();
    if (!s.anomaly) Vibration.cancel();
  }, []);

  const openCheck = () => {
    if (checkOpenRef.current) return;
    checkOpenRef.current = true;
    Vibration.vibrate([0, 600, 400, 600, 400, 600]);
    if (speakRef.current.on) say(tRef.current.areYouSafe, speakRef.current.lang);
    navigate('/trip/check');
  };

  const refresh = useCallback(async () => {
    try {
      const r = await get('/trips/active');
      setLive(r.trip ? r : null);
      setOnline(true);
      if (r.trip && r.anomaly) openCheck();
      return r.trip ? r : null;
    } catch (e) {
      if (e.code === 'network') setOnline(false);
      return liveRef.current;
    }
  }, []);

  // Account change: forget everything about the previous account's trips.
  useEffect(() => {
    setLastEnded(null);
    setLastPos(null);
    queueRef.current = [];
    arrivePendingRef.current = false;
    setQueued(0);
    if (user) refresh();
    else setLive(null);
  }, [user?.id, refresh]);

  const reportAnomaly = useCallback(
    async (type, value) => {
      const l = liveRef.current;
      if (!l || busyRef.current || l.anomaly) return;
      busyRef.current = true;
      try {
        const p = posRef.current;
        const r = await post(`/trips/${l.trip.id}/anomaly`, { type, value, lat: p?.lat, lng: p?.lng });
        setLive((prev) => (prev ? { ...prev, anomaly: r.anomaly, trip: { ...prev.trip, safety: 'VERIFICATION' } } : prev));
        showLocalNotification(tRef.current.areYouSafe, tRef.current[`anomaly${type}`], { screen: '/trip/check' });
        openCheck();
      } catch {
        // offline: we'll detect again on the next position
      } finally {
        busyRef.current = false;
      }
    },
    [],
  );

  // Ends the trip on the server first. If that fails (no internet), the trip stays on the
  // phone and the error goes to the caller: otherwise the contacts would keep following a
  // trip the app has already forgotten.
  const endTrip = useCallback(async (reason = 'MANUEL') => {
    const l = liveRef.current;
    if (!l) return;
    const r = await post(`/trips/${l.trip.id}/end`, { reason });
    arrivePendingRef.current = false;
    Vibration.cancel();
    setLastEnded({ ...l, trip: r.trip || l.trip });
    setLive(null);
  }, []);

  const handlePosition = useCallback(
    async (loc) => {
      const l = liveRef.current;
      if (!l) return;
      const p = {
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
        acc: loc.coords.accuracy,
        speed: loc.coords.speed,
        at: loc.timestamp || Date.now(),
      };
      posRef.current = p;
      setLastPos(p);
      setWeakGps(p.acc != null && p.acc > 50);
      // Draw the path travelled so far (only reasonably precise points).
      if (p.acc == null || p.acc <= 50) {
        setLive((prev) => (prev ? { ...prev, trail: [...(prev.trail || []), [p.lat, p.lng]].slice(-1000) } : prev));
      }

      const res = detectorRef.current?.check(p, l.trip);
      if (res?.arrived || arrivePendingRef.current) {
        try {
          await endTrip('ARRIVE');
          navigate('/trip/arrived', true);
        } catch (e) {
          arrivePendingRef.current = true;
          if (e.code === 'network') setOnline(false);
          if (e.status === 409) refresh(); // already ended on the server
        }
        return;
      }
      if (res?.anomaly) reportAnomaly(res.anomaly.type, res.anomaly.value);

      if (Date.now() - lastSentRef.current < 4000) return;
      lastSentRef.current = Date.now();
      try {
        const r = await post(`/trips/${l.trip.id}/position`, { ...p, battery: batteryRef.current });
        setOnline(true);
        applyServerState(r);
        // Back online: send the positions recorded while offline, in order.
        if (queueRef.current.length) {
          const batch = queueRef.current.splice(0, 200);
          post(`/trips/${l.trip.id}/positions`, { points: batch })
            .then(() => setQueued(queueRef.current.length))
            .catch(() => {
              queueRef.current.unshift(...batch);
            });
        }
      } catch (e) {
        if (e.code === 'network') {
          setOnline(false);
          // Offline: keep the position to send it later (max ~1 h of positions).
          queueRef.current.push(p);
          if (queueRef.current.length > 720) queueRef.current.shift();
          setQueued(queueRef.current.length);
        }
        if (e.status === 409) refresh(); // trip ended elsewhere (e.g. sharing expired)
      }
    },
    [applyServerState, endTrip, reportAnomaly, refresh],
  );

  // Start/stop GPS when a trip starts/ends.
  useEffect(() => {
    if (!tripId) return undefined;
    let sub = null;
    let cancelled = false;
    detectorRef.current = createDetector({ ...DEFAULT_RULES, ...(liveRef.current?.rules || {}) });
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted' || cancelled) return;
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 0 },
        (loc) => !simRef.current && handlePosition(loc),
      );
      if (cancelled) sub.remove();
    })();
    const readBattery = () =>
      Battery.getBatteryLevelAsync()
        .then((b) => {
          batteryRef.current = b >= 0 ? b : null;
        })
        .catch(() => {});
    readBattery();
    const batteryTimer = setInterval(readBattery, 60e3);

    // Every 5 s: re-check stop/delay even without new GPS fixes, and sync with the server.
    const tick = setInterval(async () => {
      const l = liveRef.current;
      const p = posRef.current;
      if (l && p && detectorRef.current) {
        const res = detectorRef.current.check({ ...p, acc: Math.min(p.acc ?? 0, 50), stale: true }, l.trip);
        if (res?.anomaly) reportAnomaly(res.anomaly.type, res.anomaly.value);
      }
      if (Date.now() - lastSentRef.current > 8000) {
        try {
          const r = await get(`/trips/${tripId}/live`);
          setOnline(true);
          if (r.trip?.status !== 'EN_COURS') {
            setLive(null);
            return;
          }
          applyServerState({ safety: r.trip.safety, eta: r.trip.eta, anomaly: r.anomaly, alerts: r.alerts, ping: r.trip.ping, reassured_at: r.trip.reassured_at, trail: r.trail });
        } catch (e) {
          if (e.code === 'network') setOnline(false);
        }
      }
    }, 5000);

    return () => {
      cancelled = true;
      sub?.remove();
      clearInterval(tick);
      clearInterval(batteryTimer);
      deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [tripId, handlePosition, applyServerState, reportAnomaly]);

  // Test mode: walk along the planned route by itself (30 m every 2 s).
  useEffect(() => {
    simRef.current = simulating;
    if (!simulating || !tripId) return undefined;
    const timer = setInterval(() => {
      const route = liveRef.current?.trip.route;
      if (!route || route.length < 2) return;
      if (simProgress.current.route !== route) simProgress.current = { route, meters: 0 }; // new route: start over
      simProgress.current.meters += 30;
      const p = pointAlong(route, simProgress.current.meters);
      handlePosition({ coords: { latitude: p.lat, longitude: p.lng, accuracy: 5, speed: 1.4 }, timestamp: Date.now() });
      if (p.done) setSimulating(false);
    }, 2000);
    return () => clearInterval(timer);
  }, [simulating, tripId, handlePosition]);
  useEffect(() => {
    if (!tripId) setSimulating(false);
  }, [tripId]);

  const value = useMemo(
    () => ({
      live: active,
      lastEnded,
      lastPos,
      online,
      weakGps,
      demo,
      setDemo,
      refresh,
      startTrip: async (body) => {
        const r = await post('/trips', body);
        posRef.current = body.start ? { ...body.start, acc: null, at: Date.now() } : null;
        setLive(r);
        return r;
      },
      endTrip,
      respond: async (answer, pin) => {
        const l = liveRef.current;
        if (!l?.anomaly) return null;
        Vibration.cancel();
        const p = posRef.current;
        const r = await post(`/anomalies/${l.anomaly.id}/respond`, { answer, pin, lat: p?.lat, lng: p?.lng });
        if (answer === 'EN_SECURITE') detectorRef.current?.snooze(l.anomaly.type);
        // After a detour the traveller confirmed: plan a new route from where they are.
        if (answer === 'EN_SECURITE' && l.anomaly.type === 'DETOUR' && p) {
          post(`/trips/${l.trip.id}/reroute`, { lat: p.lat, lng: p.lng })
            .then((rr) => applyServerState({ route: rr.route, distance_m: rr.distance_m, eta: rr.eta, anomaly: null }))
            .catch(() => {});
        }
        await refresh();
        return r;
      },
      sos: async () => {
        const l = liveRef.current;
        if (!l) throw Object.assign(new Error('no_trip'), { code: 'no_trip' });
        const p = posRef.current;
        const r = await post(`/trips/${l.trip.id}/sos`, { lat: p?.lat, lng: p?.lng });
        await refresh();
        return r.alert;
      },
      resolve: async (pin) => {
        const l = liveRef.current;
        if (!l) return;
        const p = posRef.current;
        await post(`/trips/${l.trip.id}/resolve`, { pin, lat: p?.lat, lng: p?.lng });
        await refresh();
      },
      reassure: async () => {
        const l = liveRef.current;
        if (!l) return;
        await post(`/trips/${l.trip.id}/reassure`);
        setLive((prev) => (prev ? { ...prev, trip: { ...prev.trip, reassured_at: Date.now() } } : prev));
      },
      extend: async (minutes) => {
        const l = liveRef.current;
        if (!l) return;
        const r = await post(`/trips/${l.trip.id}/extend`, { minutes });
        setLive((prev) => (prev ? { ...prev, trip: { ...prev.trip, eta: r.eta } } : prev));
        detectorRef.current?.snooze('RETARD');
      },
      simulate: (type) => {
        const values = { DETOUR: 420, ARRET: 5, RETARD: 12, VITESSE: 64, ACCIDENT: 5 };
        reportAnomaly(type, values[type]);
      },
      simulating,
      setSimulating,
      queued,
      report: reportAnomaly,
      setCheckOpen: (v) => {
        checkOpenRef.current = v;
      },
    }),
    [active, lastEnded, lastPos, online, weakGps, demo, refresh, endTrip, reportAnomaly, simulating, applyServerState, queued],
  );

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export const useTrip = () => useContext(TripContext);
