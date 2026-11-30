// SafeTrip relay (Cloudflare Worker).
// Some networks (e.g. a university Wi-Fi) block the Oracle server's IP address. Cloudflare's
// addresses are almost never blocked, so the app talks to this Worker, which forwards every
// request unchanged to the Oracle server. No data is stored here: the server stays the only backend.
//
// Setup (Cloudflare dashboard): Workers & Pages → Create → Worker → paste this file → Deploy,
// then Settings → Variables and Secrets → add a Secret named RELAY_KEY (same value as the
// server's RELAY_KEY), so the server can trust the real visitor address sent below.
const ORIGIN = 'https://92-6-62-221.sslip.io';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const target = ORIGIN + url.pathname + url.search;
    const headers = new Headers(request.headers);
    headers.delete('host');
    // The visitor's real address, for the server's anti-abuse limits (trusted only with the key).
    headers.set('x-client-ip', request.headers.get('cf-connecting-ip') || '');
    headers.set('x-relay-key', env.RELAY_KEY || '');
    const init = { method: request.method, headers, redirect: 'manual' };
    if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body;
    try {
      const res = await fetch(target, init);
      return new Response(res.body, res);
    } catch {
      return new Response(JSON.stringify({ error: 'relais_indisponible' }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      });
    }
  },
};
