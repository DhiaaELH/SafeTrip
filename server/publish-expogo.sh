#!/usr/bin/env bash
# Build the app and put it on the Oracle server, so friends can open it in Expo Go
# (Enter URL manually: exp://92-6-62-221.sslip.io/expo). No Expo account needed.
# Run from Git Bash:  bash server/publish-expogo.sh
set -euo pipefail
cd "$(dirname "$0")/../app"
OUT=../.expogo-dist
rm -rf "$OUT"
CI=1 npx expo export --platform android --no-bytecode --output-dir "$OUT"  # Expo Go runs plain JavaScript, not Hermes bytecode
npx expo config --type public --json > "$OUT/expoConfig.json"
rm -f "$OUT"/_expo/static/js/*/*.map "$OUT"/_expo/static/js/*/*.js.map
REL=$(date +%Y%m%d-%H%M%S)
tar czf - -C "$OUT" . | ssh oracle "
  set -e
  mkdir -p /opt/safetrip/data/expogo/$REL
  tar xzf - -C /opt/safetrip/data/expogo/$REL
  echo $REL > /opt/safetrip/data/expogo/current
  # keep the 3 most recent releases
  cd /opt/safetrip/data/expogo && ls -1d 20*/ | sort | head -n -3 | xargs -r rm -rf
"
rm -rf "$OUT"
echo "Published release $REL. Friends open: exp://92-6-62-221.sslip.io/expo"
