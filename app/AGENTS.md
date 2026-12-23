# SafeTrip app — notes for AI assistants

- Expo SDK 58, React Native, Expo Router (screens in `src/app/`, logic in `src/lib/`, components in `src/components/`).
- Must work in **Expo Go on Android**: only Expo Go's built-in native modules. Dev-build-only features are guarded in `src/lib/native.js` and listed in `../DEV_BUILD_FEATURES.md`.
- Expo APIs change every SDK: check https://docs.expo.dev/versions/v58.0.0/ instead of relying on memory.
- Add packages with the SDK's version: `npm install <pkg>@<version from node_modules/expo/bundledNativeModules.json>` (`npx expo install` fails in Git Bash on this machine).
- Every user-facing text exists in French, Arabic and English (`src/lib/i18n.js`, `src/lib/i18n_extra.js`).
- Compile check: `CI=1 npx expo export --platform android --output-dir ../../.expo-export-test` (then delete that folder).
- Open links only through `src/lib/links.js` (`callNumber`, `openFile`); every WebView spreads `lockedWebView` from `src/lib/webview.js`.
- `plugins/withAndroidSecurity.js` holds the APK's security settings (HTTPS only, release signing, R8, removed receivers, Android 10 minimum). It changes the installed APK only, never Expo Go. The signing key is outside the repository.
- Tests: `npm test` here and in `../server`.
- The test accounts on the login screen are wanted, in Expo Go and in the APK: the app is shown at the university.
