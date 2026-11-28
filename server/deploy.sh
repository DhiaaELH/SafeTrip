#!/usr/bin/env bash
# Copy the server code to the Oracle server and restart it.
# Run from Git Bash:  bash server/deploy.sh
set -euo pipefail
cd "$(dirname "$0")"
tar czf - package.json src | ssh oracle '
  set -e
  cd /opt/safetrip
  tar xzf -
  npm install --omit=dev --no-audit --no-fund -q
  sudo systemctl restart safetrip
  sleep 2
  systemctl is-active safetrip
  curl -s localhost:3000/health
'
echo
echo "Deployed."
