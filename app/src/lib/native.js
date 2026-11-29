// Native features that are NOT included in Expo Go. They only load in an installed
// build (EAS / development build); in Expo Go they are null and the UI says so.
import Constants from 'expo-constants';

export const IN_EXPO_GO = Constants.executionEnvironment === 'storeClient';

function optional(load) {
  if (IN_EXPO_GO) return null;
  try {
    return load();
  } catch {
    return null;
  }
}

// Voice commands ("accident", "choking"…).
export const SpeechRecognition = optional(() => require('expo-speech-recognition'));
// Volume-button SOS.
export const VolumeManager = optional(() => require('react-native-volume-manager'));
// SOS shortcut on the app icon (long press).
export const QuickActions = optional(() => require('expo-quick-actions'));
