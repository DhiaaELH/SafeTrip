// Bottom navigation: Home · Contacts · [ Trip ] · History · Settings.
// The middle button is the app's main action (start / open the trip), raised with a glow.
import { Image, Pressable, View } from 'react-native';
import { Tabs } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Txt } from '../../components/ui';
import { useI18n } from '../../lib/i18n';
import { useTrip } from '../../lib/tracking';
import { colors, glow, makeStyles, radius, safetyColor, space } from '../../lib/theme';

const ICONS = { index: 'home', contacts: 'users', history: 'clock', settings: 'settings' };
const ROUTE_ICON = require('../../../assets/images/route.png'); // white route drawing (docs/location-pin.png)

// SDK 58 tab bar props: { state, descriptors, emitter, navigateToTab, insets }.
function TabBar({ state, navigateToTab, emitter }) {
  const insets = useSafeAreaInsets();
  const { t, row } = useI18n();
  const { live } = useTrip();
  const s = useStyles();
  const labels = { index: t.tabHome, contacts: t.tabContacts, trip: t.tabTrip, history: t.tabHistory, settings: t.settings };

  const press = (r, focused) => {
    const e = emitter?.emit?.({ type: 'tabPress', target: r.key, canPreventDefault: true });
    if (!focused && !e?.defaultPrevented) navigateToTab(r.key);
  };

  return (
    <View style={[s.wrap, { paddingBottom: Math.max(insets.bottom, space.s) }]} pointerEvents="box-none">
      <View style={[s.bar, { flexDirection: row }]}>
        {state.routes.map((r, i) => {
          const focused = state.index === i;
          if (r.name === 'trip') {
            const liveColor = live ? safetyColor(live.trip.safety) : null;
            return (
              <Pressable key={r.key} onPress={() => press(r, focused)} accessibilityRole="tab" accessibilityLabel={labels.trip} style={s.fabSlot}>
                <LinearGradient
                  colors={live ? [liveColor, liveColor] : [colors.violet, colors.violet2]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[s.fab, glow(live ? liveColor : colors.violet)]}
                >
                  {live ? (
                    <Icon name="navigation" size={26} color={colors.white} />
                  ) : (
                    <Image source={ROUTE_ICON} style={{ width: 40, height: 40 }} resizeMode="contain" accessibilityIgnoresInvertColors />
                  )}
                </LinearGradient>
              </Pressable>
            );
          }
          return (
            <Pressable key={r.key} onPress={() => press(r, focused)} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={labels[r.name]} style={s.item}>
              <Icon name={ICONS[r.name]} size={22} color={focused ? colors.text : colors.textFaint} />
              {focused ? <View style={s.dot} /> : <Txt size="small" color={colors.textFaint} numberOfLines={1} style={{ fontSize: 10, lineHeight: 14 }}>{labels[r.name]}</Txt>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="contacts" />
      <Tabs.Screen name="trip" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.m },
  bar: {
    height: 68,
    borderRadius: radius.xl,
    backgroundColor: c.surface,
    alignItems: 'center',
    paddingHorizontal: space.s,
    shadowColor: c.shadow,
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 16,
  },
  item: { flex: 1, height: 68, alignItems: 'center', justifyContent: 'center', gap: 4 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: c.violet },
  fabSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fab: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: -28 },
}));
