# Features to test in an installed build

These features are written and configured. They don't run in **Expo Go**, because Expo Go doesn't include their native code. They need an installed build of the app (EAS / development build). In Expo Go, the app shows "Available in the installed version of the app" next to them.

| Feature | Where in the app | Why Expo Go can't run it |
|---|---|---|
| Voice commands ("accident", "choking"…) open the right first-aid guide | Emergency → Voice command | Speech recognition (`expo-speech-recognition`) |
| 5 presses on the volume button = SOS | Settings → Security | Volume button events (`react-native-volume-manager`) |
| SOS shortcut on the app icon (long press the icon) | Settings → Security | Home-screen shortcuts (`expo-quick-actions`) |
| Tracking with the app closed | Settings → Security | Background location with a foreground service (`expo-task-manager`) |
| Push notifications when the app is closed (alerts, invitations…) | Everywhere | Remote push was removed from Expo Go on Android (needs Firebase Cloud Messaging set up in the build) |

Also worth re-testing in the installed build (they work in Expo Go, but only while the app is open):
- crash detection, shake-to-SOS, alert recording, volunteer location updates;
- the offline map (it depends on how Android keeps the web cache).
