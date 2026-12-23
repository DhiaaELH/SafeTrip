# SafeTrip server

The backend (Node.js + SQLite) runs on the project's Oracle Cloud server at `https://92-6-62-221.sslip.io`. The phone app connects to it automatically; you don't need to run it to use the app.

## Running the server

- Code: `server/src`. The data is stored in `/opt/safetrip/data/safetrip.db` on the server.
- Update the server after changing its code: `bash server/deploy.sh` (from Git Bash).
- Logs: `ssh oracle "journalctl -u safetrip -n 50"`
- HTTPS comes from Caddy and Let's Encrypt. The `sslip.io` name points to the server's IP address.
- If the server's public IP changes, update `app/src/lib/config.js`, `/etc/caddy/Caddyfile` and `PUBLIC_URL` in `/etc/systemd/system/safetrip.service`.

## Running it on a computer

```bash
npm install
npm start          # http://localhost:3000/health
npm test
```
Needs Node 22 or later. `HOST=0.0.0.0` lets phones on the same Wi-Fi reach it, and `ENABLE_TEST_SCENARIOS=1 node src/demo.js reset` creates the test accounts. To point the app at it, see the main `README.md`.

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

## Places nearby (hospitals, pharmacies, police…)

The public OpenStreetMap query servers (Overpass) are often slow or saturated, so the server keeps its own copy of the useful places in Tunisia: hospitals, clinics, pharmacies, police, fuel, rest areas, and cafés/restaurants with opening hours. That's about 2,600 places, stored in the `places` table.
- The copy refreshes every week in the background. If a refresh fails, the server retries after 15 min, 30 min, 1 h… up to 12 h.
- A backup of the last full download is kept in `/opt/safetrip/data/places-seed.json`. It loads automatically if the table is empty.
- Outside Tunisia, the server falls back to a live query.
