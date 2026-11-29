import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Poppins_400Regular, Poppins_600SemiBold, Poppins_700Bold_Italic } from '@expo-google-fonts/poppins';
import { I18nProvider } from '../lib/i18n';
import { AuthProvider, useAuth } from '../lib/auth';
import { NotificationsProvider } from '../lib/notify';
import { TripProvider } from '../lib/tracking';
import { TripExtrasProvider } from '../lib/tripExtras';
import '../lib/background'; // defines the background location task at start-up
import { colors, ThemeProvider, useTheme } from '../lib/theme';
import { PrefsProvider, usePrefs } from '../lib/prefs';
import { useEffect } from 'react';
import { get } from '../lib/api';

function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={colors.violet} size="large" />
    </View>
  );
}

// When an account logs in, the phone's medical-ID copy (readable without logging in)
// must be that account's own, never the previous account's.
function AccountSync() {
  const { user } = useAuth();
  const { prefs, setPref } = usePrefs();
  useEffect(() => {
    if (!user) return;
    if (prefs.deviceMedical && prefs.deviceMedical.owner !== user.id) setPref('deviceMedical', null);
    get('/me/medical')
      .then((r) => setPref('deviceMedical', { owner: user.id, data: r.medical || {} }))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  return null;
}

function RootStack() {
  const { user, ready } = useAuth();
  const { isDark } = useTheme();
  const [fontsLoaded] = useFonts({ Poppins_400Regular, Poppins_600SemiBold, Poppins_700Bold_Italic }); // bold italic: login wordmark only
  if (!ready || !fontsLoaded) return <Splash />;
  return (
    <NotificationsProvider>
      <AccountSync />
      <TripProvider>
        <TripExtrasProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
          <Stack.Protected guard={!!user}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="trip/check" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="trip/sos" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="trip/arrived" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="trip/[id]" />
            <Stack.Screen name="follow/[id]" />
            <Stack.Screen name="contact/new" options={{ presentation: 'modal' }} />
            <Stack.Screen name="pick" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="notifications" />
            <Stack.Screen name="protection" />
            <Stack.Screen name="group/new" options={{ presentation: 'modal' }} />
            <Stack.Screen name="group/[id]" />
            <Stack.Screen name="trip/checklist" options={{ presentation: 'modal' }} />
          </Stack.Protected>
          <Stack.Protected guard={!user}>
            <Stack.Screen name="login" options={{ animation: 'fade' }} />
          </Stack.Protected>
          {/* Emergency tools: available with or without an account */}
          <Stack.Screen name="urgence/index" />
          <Stack.Screen name="urgence/guide/index" />
          <Stack.Screen name="urgence/guide/[id]" />
          <Stack.Screen name="urgence/rcp" />
          <Stack.Screen name="urgence/numeros" />
          <Stack.Screen name="urgence/fiche" />
          <Stack.Screen name="urgence/proximite" />
          <Stack.Screen name="urgence/constat" />
          <Stack.Screen name="urgence/panne" />
          <Stack.Screen name="urgence/faux-appel" />
          <Stack.Screen name="urgence/appel" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="urgence/quiz/index" />
          <Stack.Screen name="urgence/quiz/[id]" />
          <Stack.Screen name="urgence/benevole" />
        </Stack>
        </TripExtrasProvider>
      </TripProvider>
    </NotificationsProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <PrefsProvider>
        <I18nProvider>
          <AuthProvider>
            <RootStack />
          </AuthProvider>
        </I18nProvider>
        </PrefsProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
