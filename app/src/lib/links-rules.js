// Pure rules used by links.js (kept apart so they can be tested without a phone).

// "+216 71-341 250" -> "tel:+21671341250". Anything that is not a phone number gives null:
// no service codes (* and #), no other scheme.
export function phoneUrl(number) {
  const digits = String(number ?? '').trim().replace(/[\s().\-/]/g, '');
  return /^\+?\d{2,15}$/.test(digits) ? `tel:${digits}` : null;
}

// The address must be one of the servers written in config.js (https in the published app).
export function isOurFile(url, servers) {
  const m = /^(https?:\/\/[a-z0-9.:-]+)\/media\/\d+\?[\w=&%.-]+$/i.exec(String(url));
  return !!m && servers.filter(Boolean).includes(m[1]);
}
