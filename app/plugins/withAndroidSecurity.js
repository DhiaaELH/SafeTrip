// Android security settings applied each time the native project is generated
// (npx expo prebuild / EAS build). Expo Go is not affected: it does not use this file.
// Each point answers a finding of the MobSF report (docs/securite).
const { withAndroidManifest, withAppBuildGradle, withDangerousMod, withGradleProperties } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

// Only https, and only the certificate authorities that come with Android (not the ones a
// user or a malicious app may have added).
const NETWORK_RELEASE = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
</network-security-config>
`;
// Debug builds load the JavaScript from the developer's computer over http.
const NETWORK_DEBUG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true" />
</network-security-config>
`;

const UNUSED_RECEIVERS = ['com.google.firebase.iid.FirebaseInstanceIdReceiver', 'androidx.profileinstaller.ProfileInstallReceiver'];

// Streaming formats of the audio library. SafeTrip only plays its own sounds and recordings, and
// the HLS module contains the AES/CBC code reported by MobSF.
const UNUSED_MODULES = ['hls', 'dash', 'smoothstreaming'].map((m) => `media3-exoplayer-${m}`);

const PROGUARD = `
# SafeTrip: streaming modules left out of the APK (see plugins/withAndroidSecurity.js)
-dontwarn androidx.media3.exoplayer.hls.**
-dontwarn androidx.media3.exoplayer.dash.**
-dontwarn androidx.media3.exoplayer.smoothstreaming.**
# SafeTrip never asks for a fingerprint: drop the placeholder AES/CBC key of androidx.biometric
-assumenosideeffects class androidx.biometric.CryptoObjectUtils {
    static *** createFakeCryptoObject() return null;
}
`;

const withNetworkConfig = (config) =>
  withDangerousMod(config, [
    'android',
    (c) => {
      const src = path.join(c.modRequest.platformProjectRoot, 'app', 'src');
      for (const [variant, xml] of [['main', NETWORK_RELEASE], ['debug', NETWORK_DEBUG]]) {
        const dir = path.join(src, variant, 'res', 'xml');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'network_security_config.xml'), xml);
      }
      const rules = path.join(c.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const text = fs.readFileSync(rules, 'utf8');
      if (!text.includes('# SafeTrip:')) fs.writeFileSync(rules, text.trimEnd() + '\n' + PROGUARD);
      return c;
    },
  ]);

const withManifest = (config) =>
  withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application[0];
    app.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    app.$['android:usesCleartextTraffic'] = 'false';
    const main = app.activity.find((a) => a.$['android:name'] === '.MainActivity');
    // No shared task: another app cannot slip its own screen into SafeTrip's (StrandHogg).
    main.$['android:taskAffinity'] = '';
    // Entry points brought by libraries that SafeTrip does not use: Firebase push messages (our
    // notifications are local) and the tool that lets a computer install performance profiles.
    c.modResults.manifest.$['xmlns:tools'] ??= 'http://schemas.android.com/tools';
    app.receiver ??= [];
    for (const name of UNUSED_RECEIVERS) {
      app.receiver = app.receiver.filter((x) => x.$['android:name'] !== name);
      app.receiver.push({ $: { 'android:name': name, 'tools:node': 'remove' } });
    }
    return c;
  });

const withProperties = (config, { minSdkVersion, architectures }) =>
  withGradleProperties(config, (c) => {
    const set = (key, value) => {
      c.modResults = c.modResults.filter((p) => !(p.type === 'property' && p.key === key));
      c.modResults.push({ type: 'property', key, value: String(value) });
    };
    set('android.minSdkVersion', minSdkVersion);
    set('reactNativeArchitectures', architectures.join(','));
    set('android.enableMinifyInReleaseBuilds', true); // R8: removes unused code and renames the rest
    set('android.enableShrinkResourcesInReleaseBuilds', true);
    return c;
  });

// The release APK is signed with the team's own key. The key file and its passwords stay out
// of the repository: they are read from the user's ~/.gradle/gradle.properties (or -P options).
// Without them, the build still works but is signed with the public debug key (test only).
const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (c) => {
    let g = c.modResults.contents;
    if (g.includes('SAFETRIP_KEYSTORE')) return c;
    g = g.replace(
      /signingConfigs \{\n/,
      `signingConfigs {
        release {
            if (project.hasProperty('SAFETRIP_KEYSTORE')) {
                storeFile file(SAFETRIP_KEYSTORE)
                storePassword SAFETRIP_KEYSTORE_PASSWORD
                keyAlias SAFETRIP_KEY_ALIAS
                keyPassword SAFETRIP_KEY_PASSWORD
                enableV1Signing false
                enableV2Signing true
                enableV3Signing true
            }
        }
`,
    );
    g = g.replace(
      /(release \{[^}]*?)signingConfig signingConfigs\.debug/s,
      `$1signingConfig project.hasProperty('SAFETRIP_KEYSTORE') ? signingConfigs.release : signingConfigs.debug`,
    );
    g += `
// Unused parts of the audio library (see plugins/withAndroidSecurity.js)
configurations.configureEach {
${UNUSED_MODULES.map((m) => `    exclude group: 'androidx.media3', module: '${m}'`).join('\n')}
}
`;
    c.modResults.contents = g;
    return c;
  });

module.exports = (config, { minSdkVersion = 29, architectures = ['arm64-v8a', 'armeabi-v7a', 'x86_64'] } = {}) =>
  withReleaseSigning(withProperties(withManifest(withNetworkConfig(config)), { minSdkVersion, architectures }));
