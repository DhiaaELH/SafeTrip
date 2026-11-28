import { Pressable, StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Txt } from '../../components/ui';
import { useI18n } from '../../lib/i18n';
import { useTrip } from '../../lib/tracking';
import { colors, safetyColor, space } from '../../lib/theme';

const ICONS = { index: 'home', trip: 'navigation', contacts: 'users', history: 'clock' };

// SDK 58 tab bar props: { state, descriptors, emitter, navigateToTab, insets }.
function TabBar({ state, navigateToTab, emitter }) {
  const insets = useSafeAreaInsets();
  const { t, row } = useI18n();
  const { live } = useTrip();
  const labels = { index: t.tabHome, trip: t.tabTrip, contacts: t.tabContacts, history: t.tabHistory };
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom, flexDirection: row }]}>
      {state.routes.map((r, i) => {
        const focused = state.index === i;
        const color = focused ? colors.text : colors.textFaint;
        return (
          <Pressable
            key={r.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={labels[r.name]}
            onPress={() => {
              const e = emitter?.emit?.({ type: 'tabPress', target: r.key, canPreventDefault: true });
              if (!focused && !e?.defaultPrevented) navigateToTab(r.key);
            }}
            style={styles.item}
          >
            <View style={[styles.indicator, focused && { backgroundColor: colors.blue }]} />
            <View>
              <Icon name={ICONS[r.name]} size={22} color={focused ? colors.blue : color} />
              {r.name === 'trip' && live && <View style={[styles.liveDot, { backgroundColor: safetyColor(live.trip.safety) }]} />}
            </View>
            <Txt size="small" bold={focused} color={color} center numberOfLines={1}>
              {labels[r.name]}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="trip" />
      <Tabs.Screen name="contacts" />
      <Tabs.Screen name="history" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
  item: { flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingBottom: space.s },
  indicator: { position: 'absolute', top: 0, left: space.xl, right: space.xl, height: 3 },
  liveDot: { position: 'absolute', top: -2, right: -6, width: 10, height: 10, borderWidth: 2, borderColor: colors.surface },
});
