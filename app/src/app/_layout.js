import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Poppins_400Regular, Poppins_600SemiBold } from '@expo-google-fonts/poppins';
import { I18nProvider } from '../lib/i18n';
import { AuthProvider, useAuth } from '../lib/auth';
import { NotificationsProvider } from '../lib/notify';
import { TripProvider } from '../lib/tracking';
import { colors, ThemeProvider, useTheme } from '../lib/theme';

function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={colors.violet} size="large" />
    </View>
  );
}

function RootStack() {
  const { user, ready } = useAuth();
  const { isDark } = useTheme();
  const [fontsLoaded] = useFonts({ Poppins_400Regular, Poppins_600SemiBold });
  if (!ready || !fontsLoaded) return <Splash />;
  return (
    <NotificationsProvider>
      <TripProvider>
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
          </Stack.Protected>
          <Stack.Protected guard={!user}>
            <Stack.Screen name="login" options={{ animation: 'fade' }} />
          </Stack.Protected>
        </Stack>
      </TripProvider>
    </NotificationsProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <RootStack />
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
