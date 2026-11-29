// Lets anyone open the app in Expo Go from this server, with no Expo account and without the
// developer's computer running. The app is built on the PC (`npx expo export`) and copied to
// DATA_DIR/expogo/<release>/ by publish-expogo.sh. Expo Go asks GET /expo for a manifest in the
// Expo Updates protocol (https://docs.expo.dev/technical-specs/expo-updates-1/) and then
// downloads the JavaScript bundle and the assets it lists from /expo-files/.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');

const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  ttf: 'font/ttf', otf: 'font/otf', json: 'application/json', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4',
};

function register(app, { DATA_DIR, PUBLIC_URL }) {
  const ROOT = path.join(DATA_DIR, 'expogo');
  let cache = null;

  // The current release, with file hashes computed once.
  function release() {
    const id = fs.readFileSync(path.join(ROOT, 'current'), 'utf8').trim();
    if (cache?.id === id) return cache;
    const dir = path.join(ROOT, id);
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'metadata.json'), 'utf8'));
    const config = JSON.parse(fs.readFileSync(path.join(dir, 'expoConfig.json'), 'utf8'));
    const file = (rel) => {
      const buf = fs.readFileSync(path.join(dir, rel));
      return {
        sha256: crypto.createHash('sha256').update(buf).digest('base64url'),
        md5: crypto.createHash('md5').update(buf).digest('hex'),
      };
    };
    const platforms = {};
    const unix = (rel) => rel.split('\\').join('/'); // built on Windows: "assets\abc" -> "assets/abc"
    for (const [platform, fm] of Object.entries(meta.fileMetadata || {})) {
      const bundle = unix(fm.bundle);
      const b = file(bundle);
      platforms[platform] = {
        launchAsset: {
          hash: b.sha256,
          key: b.md5,
          contentType: 'application/javascript',
          fileExtension: '.bundle',
          url: `${PUBLIC_URL}/expo-files/${id}/${bundle}`,
        },
        assets: (fm.assets || []).map((asset) => {
          const a = { ...asset, path: unix(asset.path) };
          const f = file(a.path);
          return {
            hash: f.sha256,
            key: path.basename(a.path), // the asset's md5, as the bundle refers to it
            contentType: MIME[a.ext] || 'application/octet-stream',
            fileExtension: `.${a.ext}`,
            url: `${PUBLIC_URL}/expo-files/${id}/${a.path}`,
          };
        }),
      };
    }
    // Manifest ids must be UUIDs: derive a stable one from the release name.
    const h = crypto.createHash('sha256').update(id).digest('hex');
    const uuid = `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
    cache = { id, dir, config, platforms, uuid, createdAt: new Date(fs.statSync(path.join(dir, 'metadata.json')).mtimeMs).toISOString() };
    return cache;
  }

  app.get('/expo', (req, res) => {
    let r;
    try {
      r = release();
    } catch (e) {
      if (e.code !== 'ENOENT') console.error('expo go manifest:', e.message);
      return res.status(404).json({ error: 'pas_de_version' });
    }
    const platform = String(req.get('expo-platform') || req.query.platform || 'android').toLowerCase();
    const p = r.platforms[platform];
    if (!p) return res.status(406).json({ error: 'plateforme_non_disponible' });
    const sdk = r.config.sdkVersion;
    const manifest = {
      id: r.uuid,
      createdAt: r.createdAt,
      runtimeVersion: `exposdk:${sdk}`,
      launchAsset: p.launchAsset,
      assets: p.assets,
      metadata: {},
      extra: {
        expoClient: { ...r.config, hostUri: new URL(PUBLIC_URL).host + '/expo' },
        scopeKey: `@${r.config.owner || 'anonymous'}/${r.config.slug}`,
        eas: r.config.extra?.eas || {},
      },
    };
    res.set('expo-protocol-version', '1');
    res.set('expo-sfv-version', '0');
    res.set('cache-control', 'private, max-age=0');
    const accept = String(req.get('accept') || '');
    if (accept.includes('multipart/mixed')) {
      const boundary = `safetrip-${crypto.randomBytes(8).toString('hex')}`;
      res.set('content-type', `multipart/mixed; boundary=${boundary}`);
      return res.end(
        `--${boundary}\r\ncontent-disposition: form-data; name="manifest"\r\ncontent-type: application/json; charset=utf-8\r\n\r\n` +
          `${JSON.stringify(manifest)}\r\n--${boundary}--\r\n`,
      );
    }
    res.set('content-type', accept.includes('application/expo+json') ? 'application/expo+json' : 'application/json');
    res.end(JSON.stringify(manifest));
  });

  // Bundle and assets (file names contain their hash, so they never change).
  app.use('/expo-files', express.static(ROOT, { immutable: true, maxAge: '365d', index: false, dotfiles: 'ignore' }));
}

module.exports = { register };
