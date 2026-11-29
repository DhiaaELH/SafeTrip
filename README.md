# SafeTrip

SafeTrip is a phone app that lets you share a trip with trusted contacts. If something unusual happens, the app first asks you "Are you safe?". It alerts your contacts only if you don't answer or if you ask for help. It also has a manual SOS button.

- `app/` is the phone app (React Native, Expo SDK 58). You test it with **Expo Go**.
- `server/` is the backend (Node.js and SQLite). It runs on the Oracle Cloud server at `https://138-2-185-201.sslip.io`.

## Run the app on your phone

```bash
cd app
npm install        # first time only
npx expo start
```

Scan the QR code with Expo Go (Android). Your phone and computer must be on the same Wi-Fi.
If the QR code doesn't connect, run `npx expo start --tunnel` instead.

## For teammates: run the app on your phone

The backend already runs on our Oracle server. You only run the phone app, and it connects to that server automatically.

1. Install [Node.js](https://nodejs.org) (LTS) and [Git](https://git-scm.com), and install **Expo Go** from the Play Store.
2. Get the code and start it:
   ```bash
   git clone https://github.com/DhiaaELH/safetrip.git
   cd safetrip/app
   npm install
   npx expo start
   ```
3. Scan the QR code with Expo Go. Your phone and computer must be on the same Wi-Fi; otherwise use `npx expo start --tunnel`.
4. Log in with a test account (the buttons on the login screen fill it in) or create your own account.

Only the server owner can change the server. If you modify `server/`, open a pull request; the owner deploys it with `bash server/deploy.sh`.

## Features (from the project's feature list)

| # | Feature | Where |
|---|---------|-------|
| 1 | Account and login (email and password) | Login screen |
| 2 | Trusted contacts, invitations, accept or decline | Contacts tab |
| 3 | Create, start, follow and end a trip (destination, car or on foot, calculated or self-set duration, safety margin) | Trip tab |
| 4 | Real-time GPS, position published every ~5 s | Trip tab (live map) |
| 5 | Share the trip with a contact who accepted the invitation; "Are you OK?" / "All good" messages in the app | Contacts → I follow, companion view |
| 6 | Route, distance, duration, ETA (OpenStreetMap) | Trip creation and live view |
| 7 | Detection: detour > 300 m, stop > 5 min, delay > 10 min | `app/src/lib/detector.js` |
| 8 | "Are you safe?" check with a 60 s countdown | `app/src/app/trip/check.js` |
| 9 | Manual SOS (5 s to cancel): an SOS message in SafeTrip with the last position and time | `app/src/app/trip/sos.js` |
| 10 | Notifications inside the app and on the phone (no SMS) | `app/src/lib/notify.js` |
| 11 | History, trip details, safety log, sharing stops at the end | History tab |

Rules from the UML file: there is no tracking without consent, there is no alert without asking first, the traveller controls sharing, and the authorities are never called automatically. A manual button calls 197.

## Limits of the Expo Go version

- Expo Go on Android cannot receive **push notifications** from a server. Instead, alerts appear in the contact's SafeTrip app while it is open (the app checks for news every 5 s). A contact needs a SafeTrip account to receive alerts.
- Tracking works while the app is **open**. The screen stays awake during a trip. Tracking in the background needs a development build (EAS).
- Test mode (Settings → Test mode) adds buttons that simulate a detour, a stop or a delay.

## Server

- Code: `server/src`. The data is stored in `/opt/safetrip/data/safetrip.db` on the server.
- Update the server after changing its code: `bash server/deploy.sh` (from Git Bash).
- Logs: `ssh oracle "journalctl -u safetrip -n 50"`
- HTTPS comes from Caddy and Let's Encrypt. The `sslip.io` name points to the server's IP address.
- If the server's public IP changes, update `app/src/lib/config.js`, `/etc/caddy/Caddyfile` and `PUBLIC_URL` in `/etc/systemd/system/safetrip.service`.

## Test accounts and scenarios

Mock accounts live on the server (test data only). The password for all of them is **`SafeTrip2026`**.
On the login screen, the Amira / Sana / Yassine buttons fill in the email and password for you.

| Account | Role in the demo |
|---------|------------------|
| `amira@safetrip.test` | **Main account.** Has a trip history and favourite places. Sana follows her; Mehdi hasn't answered her invitation yet; Rana's invitation is waiting for her answer; she follows Yassine and Sana. |
| `sana@safetrip.test` | Mother. Follows Amira. Automatically accepts invitations from test accounts. Use her on a second phone to see the contact's side. |
| `yassine@safetrip.test` | Mock traveller driven by the scenarios. |
| `mehdi@safetrip.test` | Never answers (pending invitation). |
| `rana@safetrip.test` | Invited Amira (to test accept / decline). |

**Settings → Test scenarios** (visible only with a `@safetrip.test` account). Yassine makes a ~1.2 km trip near you, and you follow it from Home → "Watching over":
- Normal trip: he arrives, and you get the "arrived safely" notification.
- Stop with no answer: he stops and doesn't answer the check, so the alert reaches you after 60 s.
- Detour: he goes off route, confirms he is OK, and gets a new route.
- SOS: SOS halfway.
- Help request: he answers "I need help" to a check.
- Sana asks how you are: start your own trip first, then Sana sends "Are you OK?".

**Settings → Test mode** adds, during your own trip, a "Simulate my movement" button (the app walks the route by itself) and buttons that fake a detour, a stop or a delay.

Recreate all test data: Settings → Test scenarios → "Reset the test data", or
`ssh oracle "cd /opt/safetrip && DATA_DIR=/opt/safetrip/data node src/demo.js reset"`.
Scenarios are enabled by `ENABLE_TEST_SCENARIOS=1` in the server's systemd service. Remove that line before a real launch.
