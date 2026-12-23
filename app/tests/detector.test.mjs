// Unit tests of the anomaly detector and the distance helpers (no phone needed).
//
//   cd app && npm test
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// The app's files import each other without ".js" (Metro adds it): do the same here.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.')) return next(specifier + '.js', context);
      throw e;
    }
  },
});
const { createDetector } = await import('../src/lib/detector.js');
const { distance, distanceToRoute, remainingDistance, pointAlong } = await import('../src/lib/geo.js');

const MIN = 60e3;
const T0 = 1_800_000_000_000;
// A straight 2 km street going north in Tunis.
const ROUTE = Array.from({ length: 21 }, (_, i) => [36.8 + i * 0.0009, 10.18]);
const DEST = { lat: ROUTE[20][0], lng: 10.18 };
const trip = (over = {}) => ({ kind: 'trajet', mode: 'pied', route: ROUTE, dest: DEST, eta: T0 + 30 * MIN, ...over });
const at = (i, east = 0) => ({ lat: ROUTE[i][0], lng: 10.18 + east / 89000, acc: 5, speed: 1.3 });

describe('Détecteur d’anomalies', () => {
  test('un trajet normal ne déclenche rien', () => {
    const d = createDetector();
    for (let i = 0; i < 18; i++) assert.deepEqual(d.check(at(i), trip(), T0 + i * MIN), {});
  });

  test("l'arrivée est reconnue à moins de 50 m de la destination", () => {
    assert.equal(createDetector().check(at(20), trip(), T0).arrived, true);
  });

  test('un détour de plus de 300 m est signalé après 3 positions de suite, pas avant', () => {
    const d = createDetector();
    assert.deepEqual(d.check(at(5, 400), trip(), T0), {});
    assert.deepEqual(d.check(at(5, 410), trip(), T0 + 5000), {});
    const r = d.check(at(5, 420), trip(), T0 + 10000);
    assert.equal(r.anomaly.type, 'DETOUR');
    assert.ok(r.anomaly.value > 300);
  });

  test('un écart de 200 m reste toléré', () => {
    const d = createDetector();
    for (let i = 0; i < 10; i++) assert.deepEqual(d.check(at(5 + (i % 3), 200), trip(), T0 + i * 5000), {});
  });

  test('un arrêt est signalé au bout de 5 minutes', () => {
    const d = createDetector();
    const stop = { ...at(5), speed: 0 };
    d.check(stop, trip(), T0);
    assert.deepEqual(d.check(stop, trip(), T0 + 4 * MIN), {});
    assert.equal(d.check(stop, trip(), T0 + 5 * MIN).anomaly.type, 'ARRET');
  });

  test('un retard est signalé 10 minutes après l’heure prévue', () => {
    const d = createDetector();
    const t = trip({ eta: T0 });
    assert.deepEqual(d.check(at(5), t, T0 + 9 * MIN), {});
    assert.equal(d.check(at(6), t, T0 + 10 * MIN).anomaly.type, 'RETARD');
  });

  test('à pied, une vitesse de 60 km/h est anormale ; en voiture, non', () => {
    const fast = (i) => ({ ...at(i), speed: 60 / 3.6 });
    const walk = createDetector();
    walk.check(fast(1), trip(), T0);
    walk.check(fast(2), trip(), T0 + 5000);
    assert.equal(walk.check(fast(3), trip(), T0 + 10000).anomaly.type, 'VITESSE');
    const car = createDetector();
    for (let i = 1; i < 6; i++) assert.deepEqual(car.check(fast(i), trip({ mode: 'voiture' }), T0 + i * 5000), {});
  });

  test('une position GPS imprécise (plus de 50 m) est ignorée', () => {
    const d = createDetector();
    for (let i = 0; i < 5; i++) assert.equal(d.check({ ...at(5, 900), acc: 120 }, trip(), T0 + i * 5000).weak, true);
  });

  test('après « Je vais bien », la même question attend 10 minutes', () => {
    const d = createDetector();
    const t = trip({ eta: T0 - 20 * MIN });
    assert.equal(d.check(at(5), t, T0).anomaly.type, 'RETARD');
    d.snooze('RETARD', T0);
    assert.deepEqual(d.check(at(6), t, T0 + 9 * MIN), {});
    assert.equal(d.check(at(7), t, T0 + 11 * MIN).anomaly.type, 'RETARD');
  });

  test('la minuterie ne surveille que le temps', () => {
    const d = createDetector();
    const t = trip({ kind: 'minuterie' });
    assert.deepEqual(d.check(at(5, 5000), t, T0), {});
    assert.equal(d.check(at(5), t, T0 + 30 * MIN).anomaly.type, 'RETARD');
  });
});

describe('Calculs de distance', () => {
  test('distance : 0,001° de latitude ≈ 111 m', () => {
    assert.ok(Math.abs(distance({ lat: 36.8, lng: 10.18 }, { lat: 36.801, lng: 10.18 }) - 111.2) < 1);
  });

  test('écart à l’itinéraire et distance restante', () => {
    assert.ok(distanceToRoute(at(5), ROUTE) < 1);
    assert.ok(Math.abs(distanceToRoute(at(5, 300), ROUTE) - 300) < 5);
    assert.ok(Math.abs(remainingDistance(at(10), ROUTE, DEST) - 1000) < 10);
  });

  test('la simulation avance bien le long du trajet', () => {
    assert.ok(Math.abs(distance(pointAlong(ROUTE, 500), at(0)) - 500) < 2);
    assert.equal(pointAlong(ROUTE, 99999).done, true);
  });
});
