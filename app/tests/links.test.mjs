// Everything the app opens outside itself goes through these two rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isOurFile, phoneUrl } from '../src/lib/links-rules.js';

const SERVERS = ['https://relais.exemple.tn', 'https://serveur.exemple.tn'];

test('un numéro de téléphone est nettoyé puis composé', () => {
  assert.equal(phoneUrl('190'), 'tel:190');
  assert.equal(phoneUrl('+216 71-341 250'), 'tel:+21671341250');
  assert.equal(phoneUrl('(71) 341.250'), 'tel:71341250');
});

test('un code de service ou une autre adresse n’est jamais composé', () => {
  for (const bad of ['*#06#', '**21*0123#', 'javascript:alert(1)', 'https://exemple.com', '', null, undefined, '1']) assert.equal(phoneUrl(bad), null, String(bad));
});

test('un fichier ne s’ouvre que sur nos serveurs', () => {
  assert.equal(isOurFile('https://serveur.exemple.tn/media/12?exp=1798006001187&sig=ab_C-9', SERVERS), true);
  for (const bad of ['https://pirate.exemple.com/media/12?exp=1&sig=a', 'http://serveur.exemple.tn/media/12?exp=1&sig=a', 'https://serveur.exemple.tn.pirate.com/media/12?exp=1&sig=a', 'https://serveur.exemple.tn/me?exp=1&sig=a', 'intent://media/12?exp=1&sig=a'])
    assert.equal(isOurFile(bad, SERVERS), false, bad);
});
