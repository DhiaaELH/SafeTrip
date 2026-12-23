// Address of the SafeTrip server (Oracle Cloud).
// sslip.io turns the server's IP address into a name so it can have HTTPS.
// If the server's public IP changes, update DIRECT_URL here and ORIGIN in relay/worker.js.
// To use a server running on your own computer, without changing this file:
//   EXPO_PUBLIC_API_URL=http://<computer's IP>:3000 npx expo start
const LOCAL_URL = process.env.EXPO_PUBLIC_API_URL;
export const DIRECT_URL = LOCAL_URL || 'https://92-6-62-221.sslip.io';

// Cloudflare relay (relay/worker.js): forwards everything to the server above. Used first,
// because some networks (e.g. a university Wi-Fi) block the server's IP address.
// Leave empty to talk to the server directly.
export const RELAY_URL = LOCAL_URL ? '' : 'https://safetrip.dhiafkiri7vr.workers.dev';

export const API_URL = RELAY_URL || DIRECT_URL;

export const EMERGENCY_NUMBER = '197'; // Police, Tunisia
