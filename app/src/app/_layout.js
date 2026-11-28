import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nProvider } from '../lib/i18n';
import { AuthProvider, useAuth } from '../lib/auth';
import { NotificationsProvider } from '../lib/notify';
import { TripProvider } from '../lib/tracking';
import { colors, isDark } from '../lib/theme';

function RootStack() {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.blue} size="large" />
      </View>
    );
  }
  return (
    <NotificationsProvider>
      <TripProvider>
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
            <Stack.Screen name="settings" />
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
      <I18nProvider>
        <AuthProvider>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <RootStack />
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
