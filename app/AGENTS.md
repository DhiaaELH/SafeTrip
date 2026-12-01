# SafeTrip app — notes for AI assistants

- Expo SDK 58, React Native, Expo Router (screens in `src/app/`, logic in `src/lib/`, components in `src/components/`).
- Must work in **Expo Go on Android**: only Expo Go's built-in native modules. Dev-build-only features are guarded in `src/lib/native.js` and listed in `../DEV_BUILD_FEATURES.md`.
- Expo APIs change every SDK: check https://docs.expo.dev/versions/v58.0.0/ instead of relying on memory.
- Add packages with the SDK's version: `npm install <pkg>@<version from node_modules/expo/bundledNativeModules.json>` (`npx expo install` fails in Git Bash on this machine).
- Every user-facing text exists in French, Arabic and English (`src/lib/i18n.js`, `src/lib/i18n_extra.js`).
- Compile check: `CI=1 npx expo export --platform android --output-dir ../../.expo-export-test` (then delete that folder).
