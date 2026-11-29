// Account protection level: which safety features are set up, and the matching shield.
//   0–2 → wooden shield (basic), 3–5 → steel kite shield (better), 6+ → sun shield (max).
import { useAuth } from './auth';
import { useAccountPrefs, usePrefs } from './prefs';
import { useData } from './useData';

export const TIERS = [
  { key: 'basic', min: 0 },
  { key: 'better', min: 3 },
  { key: 'max', min: 6 },
];

export function useProtection() {
  const { user } = useAuth();
  const { prefs, setPref } = usePrefs();
  const { acc, setAcc } = useAccountPrefs();
  const contacts = useData(user ? '/contacts' : null);

  const accepted = (contacts.data?.contacts || []).filter((c) => c.status === 'ACCEPTEE').length;
  const med = prefs.deviceMedical?.owner === user?.id ? prefs.deviceMedical?.data || {} : {};
  const medical = ['blood', 'allergies', 'medications', 'conditions', 'emergency_phone'].some((k) => med[k]);
  const trip = acc.tripOptions || {};

  const items = [
    { key: 'contacts', icon: 'users', done: accepted >= 1, href: '/contacts' },
    { key: 'medical', icon: 'file-text', done: medical, href: '/urgence/fiche' },
    { key: 'pin', icon: 'lock', done: !!user?.pin_enabled, href: '/settings' },
    { key: 'duress', icon: 'eye-off', done: !!user?.duress_enabled, href: '/settings' },
    { key: 'shake', icon: 'smartphone', done: !!prefs.shakeSos, toggle: () => setPref('shakeSos', (v) => !v) },
    {
      key: 'tripSafety',
      icon: 'zap',
      done: !!(trip.crash || trip.record !== 'off'),
      toggle: () => {
        const on = !!(trip.crash || trip.record !== 'off');
        setAcc('tripOptions', { ...trip, crash: !on, record: on ? 'off' : 'audio' });
      },
    },
    { key: 'firstaid', icon: 'award', done: (acc.badges || []).length >= 1, href: '/urgence/quiz' },
    { key: 'volunteer', icon: 'heart', done: !!user?.is_volunteer, href: '/urgence/benevole' },
  ];
  const score = items.filter((i) => i.done).length;
  const tier = [...TIERS].reverse().find((x) => score >= x.min).key;
  const next = TIERS.find((x) => x.min > score) || null;
  return { items, score, total: items.length, tier, next, reload: contacts.reload };
}
