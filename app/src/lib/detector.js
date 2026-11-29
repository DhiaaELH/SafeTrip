// "DetecteurAnomalies" from the UML: looks at each GPS position and decides
// whether something unusual is happening. It never alerts anyone by itself:
// it only asks the traveller "Are you safe?" (rule RG3).
import { distance, distanceToRoute } from './geo';

export const DEFAULT_RULES = { detourM: 300, stopMin: 5, delayMin: 10 };

const MAX_ACCURACY_M = 50; // ignore imprecise positions (UC3 alternative 1a)
const MOVE_M = 40; // moving more than this resets the "stopped" timer
const NEAR_DEST_M = 150; // stops close to the destination are normal
const ARRIVAL_M = 50;
const DETOUR_CONFIRMATIONS = 3; // 3 positions in a row (~15 s) before flagging a detour
const SNOOZE_MS = 10 * 60e3; // after "I'm OK", don't ask again for the same thing for 10 min

// Possible theft: moving much faster than the chosen travel mode allows
// (e.g. walking but going 40 km/h means the phone may be in a vehicle with someone else).
export const MAX_SPEED_KMH = { pied: 20, velo: 45, voiture: 150 };
const SPEED_CONFIRMATIONS = 3; // 3 fast positions in a row (~15 s)

export function createDetector(rules = DEFAULT_RULES) {
  let anchor = null; // last place where we started being still
  let offRoute = 0;
  let fast = 0;
  let prev = null;
  const snoozed = { DETOUR: 0, ARRET: 0, RETARD: 0, VITESSE: 0 };

  return {
    // Returns { arrived } or { anomaly: { type, value } } or {}.
    check(pos, trip, now = Date.now()) {
      if (pos.acc != null && pos.acc > MAX_ACCURACY_M) return { weak: true };
      // Check-in timer (no destination): the only check is the time running out.
      if (trip.kind === 'minuterie') {
        if (now >= trip.eta && now > snoozed.RETARD) return { anomaly: { type: 'RETARD', value: Math.round((now - trip.eta) / 60e3) } };
        return {};
      }
      const dest = trip.dest;
      const toDest = distance(pos, dest);
      if (toDest <= Math.max(ARRIVAL_M, Math.min(pos.acc || 0, 80))) return { arrived: true };

      // Speed: from the GPS, or computed from the previous position.
      // (Skipped for re-checks of an old position: `stale`.)
      if (!pos.stale) {
        let kmh = pos.speed != null && pos.speed >= 0 ? pos.speed * 3.6 : null;
        if (kmh == null && prev && now > prev.at) kmh = (distance(pos, prev) / ((now - prev.at) / 1000)) * 3.6;
        prev = { ...pos, at: now };
        const limit = MAX_SPEED_KMH[trip.mode] || MAX_SPEED_KMH.pied;
        fast = kmh != null && kmh > limit ? fast + 1 : 0;
        if (fast >= SPEED_CONFIRMATIONS && now > snoozed.VITESSE) {
          fast = 0;
          return { anomaly: { type: 'VITESSE', value: Math.round(kmh) } };
        }
      }

      // Detour: far from the planned route several times in a row.
      const off = distanceToRoute(pos, trip.route);
      offRoute = off > rules.detourM ? offRoute + 1 : 0;
      if (offRoute >= DETOUR_CONFIRMATIONS && now > snoozed.DETOUR) {
        offRoute = 0;
        return { anomaly: { type: 'DETOUR', value: Math.round(off) } };
      }

      // Long stop: hasn't moved more than MOVE_M for stopMin minutes (not near destination).
      if (!anchor || distance(pos, anchor) > MOVE_M) anchor = { ...pos, at: now };
      const stillMin = (now - anchor.at) / 60e3;
      if (stillMin >= rules.stopMin && toDest > NEAR_DEST_M && now > snoozed.ARRET) {
        anchor = { ...pos, at: now };
        return { anomaly: { type: 'ARRET', value: Math.round(stillMin) } };
      }

      // Delay: later than planned arrival + delayMin.
      const lateMin = (now - trip.eta) / 60e3;
      if (lateMin >= rules.delayMin && now > snoozed.RETARD) {
        return { anomaly: { type: 'RETARD', value: Math.round(lateMin) } };
      }
      return {};
    },
    // The traveller said they are OK: give them some quiet time for that kind of anomaly.
    snooze(type, now = Date.now()) {
      if (snoozed[type] != null) snoozed[type] = now + SNOOZE_MS;
      if (type === 'ARRET') anchor = null;
      if (type === 'DETOUR') offRoute = 0;
      if (type === 'VITESSE') fast = 0;
    },
  };
}
