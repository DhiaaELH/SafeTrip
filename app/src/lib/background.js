// Tracking with the app closed (installed app only — Expo Go has no background location).
// A background task receives positions from Android and sends them to the server.
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';
import { API_URL } from './config';
import { IN_EXPO_GO } from './native';

const TASK = 'safetrip-background-location';

// Must be defined when the app starts (this file is imported by the root layout).
if (!IN_EXPO_GO) {
  TaskManager.defineTask(TASK, async ({ data, error }) => {
    if (error || !data?.locations?.length) return;
    try {
      const token = await SecureStore.getItemAsync('token');
      const tripId = await SecureStore.getItemAsync('bgTrip');
      if (!token || !tripId) return;
      const points = data.locations.map((l) => ({ lat: l.coords.latitude, lng: l.coords.longitude, acc: l.coords.accuracy, at: l.timestamp }));
      await fetch(`${API_URL}/trips/${tripId}/positions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ points }),
      });
    } catch {
      // try again with the next batch
    }
  });
}

export async function startBackgroundTracking(tripId) {
  if (IN_EXPO_GO) return false;
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return false;
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== 'granted') return false;
  await SecureStore.setItemAsync('bgTrip', String(tripId));
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 15000,
    distanceInterval: 20,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'SafeTrip',
      notificationBody: 'Trajet en cours : vos proches suivent votre position.',
      notificationColor: '#7C3AED',
    },
  });
  return true;
}

export async function stopBackgroundTracking() {
  if (IN_EXPO_GO) return;
  await SecureStore.deleteItemAsync('bgTrip').catch(() => {});
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(TASK);
}
