// Notifications.
// Expo Go on Android cannot receive push notifications from a server, so the app
// asks our server every 5 seconds for news and shows them itself
// (as a phone notification and as a banner inside the app).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, Pressable, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { get, post } from './api';
import { useAuth } from './auth';
import { useI18n } from './i18n';
import { colors, font, makeStyles, radius, space, type } from './theme';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let permissionAsked = false;
export async function setupNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('alerts', {
      name: 'Alertes SafeTrip',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 300, 500],
    }).catch(() => {});
  }
  if (!permissionAsked) {
    permissionAsked = true;
    await Notifications.requestPermissionsAsync().catch(() => {});
  }
}

export async function showLocalNotification(title, body, data = {}) {
  const content = { title, body, data, sound: true };
  try {
    // On Android, an immediate notification on our high-importance channel.
    await Notifications.scheduleNotificationAsync({
      content,
      trigger: Platform.OS === 'android' ? { channelId: 'alerts' } : null,
    });
  } catch {
    await Notifications.scheduleNotificationAsync({ content, trigger: null }).catch(() => {});
  }
}

// Where tapping a notification should go.
export function screenFor(n) {
  const d = n.data || {};
  switch (n.kind) {
    case 'alerte':
    case 'trajet_demarre':
    case 'alerte_levee':
    case 'eta_modifiee':
      return `/follow/${d.trip_id}`;
    case 'invitation':
    case 'invitation_reponse':
      return '/contacts';
    case 'alerte_envoyee':
    case 'demande_nouvelles':
      return '/trip';
    case 'rassure':
      return `/follow/${d.trip_id}`;
    case 'panne':
    case 'batterie_faible':
    case 'media_ajoute':
      return `/follow/${d.trip_id}`;
    case 'volontaire_alerte':
      return `/urgence/benevole?lat=${d.lat}&lng=${d.lng}&distance=${d.distance_m}`;
    case 'groupe_invitation':
      return '/contacts?view=groups';
    case 'groupe_arrive':
      return `/group/${d.group_id}`;
    default:
      return '/notifications';
  }
}

// Navigate safely (the navigator may not be mounted yet right after start-up).
export function navigate(path, replace = false) {
  setTimeout(() => {
    try {
      if (replace) router.replace(path);
      else router.push(path);
    } catch {
      setTimeout(() => {
        try {
          router.push(path);
        } catch {
          // give up silently
        }
      }, 800);
    }
  }, 50);
}

const NotifContext = createContext(null);

export function NotificationsProvider({ children }) {
  const { user } = useAuth();
  const { t, row } = useI18n();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [banner, setBanner] = useState(null);
  const lastIdRef = useRef(null);
  const initializedRef = useRef(false);
  const pollingRef = useRef(false);
  const tRef = useRef(t);
  tRef.current = t;

  const textFor = useCallback((n) => {
    const f = tRef.current.notif[n.kind];
    return f ? f(n.data || {}) : n.kind;
  }, []);

  const poll = useCallback(async () => {
    // Only one check at a time: overlapping checks used to add the same notifications twice.
    if (pollingRef.current) return;
    pollingRef.current = true;
    try {
      const after = lastIdRef.current ?? 0;
      const res = await get(`/notifications?after=${after}`);
      setUnread(res.unread);
      // Ignore anything already received (in case the list moved on meanwhile).
      const r = { ...res, notifications: res.notifications.filter((n) => n.id > (lastIdRef.current ?? 0)) };
      const first = !initializedRef.current;
      initializedRef.current = true;
      if (!r.notifications.length) {
        if (lastIdRef.current == null) lastIdRef.current = 0;
        return;
      }
      lastIdRef.current = Math.max(after, ...r.notifications.map((n) => n.id));
      setItems((prev) => {
        const seen = new Set();
        return [...r.notifications, ...prev].filter((n) => (seen.has(n.id) ? false : seen.add(n.id))).slice(0, 100);
      });
      // On the very first load, only surface unread alerts from the last 30 min.
      const fresh = first
        ? r.notifications.filter((n) => !n.read && n.kind === 'alerte' && Date.now() - n.created_at < 30 * 60e3)
        : r.notifications;
      for (const n of fresh.slice(0, 3).reverse()) {
        const text = textFor(n);
        const screen = screenFor(n);
        showLocalNotification('SafeTrip', text, { screen });
        const urgent = n.kind === 'alerte' || n.kind === 'volontaire_alerte';
        setBanner({ text, screen, urgent, id: n.id });
        if (urgent) {
          Vibration.vibrate([0, 800, 300, 800, 300, 800]);
          navigate(screen);
        }
      }
    } catch {
      // offline: try again next time
    } finally {
      pollingRef.current = false;
    }
  }, [textFor]);

  useEffect(() => {
    if (!user) {
      lastIdRef.current = null;
      initializedRef.current = false;
      setItems([]);
      setUnread(0);
      return undefined;
    }
    setupNotifications();
    poll();
    let timer = setInterval(poll, 5000);
    const sub = AppState.addEventListener('change', (s) => {
      clearInterval(timer);
      if (s === 'active') {
        poll();
        timer = setInterval(poll, 5000);
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [user, poll]);

  // Tapping a phone notification opens the right screen.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      const screen = resp.notification.request.content.data?.screen;
      if (screen) navigate(screen);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!banner) return undefined;
    const timer = setTimeout(() => setBanner(null), banner.urgent ? 10000 : 5000);
    return () => clearTimeout(timer);
  }, [banner]);

  const value = useMemo(
    () => ({
      items,
      unread,
      textFor,
      markRead: async () => {
        setUnread(0);
        setItems((prev) => prev.map((n) => ({ ...n, read: true })));
        await post('/notifications/read').catch(() => {});
      },
      poll,
    }),
    [items, unread, textFor, poll],
  );

  return (
    <NotifContext.Provider value={value}>
      {children}
      {banner && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setBanner(null);
            router.push(banner.screen);
          }}
          style={[styles.banner, { top: insets.top + space.s, flexDirection: row }, banner.urgent && styles.bannerUrgent]}
        >
          <View style={[styles.bannerBar, { backgroundColor: banner.urgent ? colors.white : colors.violet }]} />
          <Text style={[styles.bannerText, banner.urgent && { color: colors.white }]} numberOfLines={2}>
            {banner.text}
          </Text>
        </Pressable>
      )}
    </NotifContext.Provider>
  );
}

export const useNotifications = () => useContext(NotifContext);

const useStyles = makeStyles((c) => ({
  banner: {
    position: 'absolute',
    left: space.l,
    right: space.l,
    minHeight: 60,
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    borderRadius: radius.l,
    backgroundColor: c.surface,
    elevation: 12,
    shadowColor: c.shadow,
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
  },
  bannerUrgent: { backgroundColor: c.red },
  bannerBar: { width: 10, height: 10, borderRadius: 5 },
  bannerText: { flex: 1, color: c.text, fontSize: type.body, fontFamily: font.bold, paddingVertical: space.m },
}));
