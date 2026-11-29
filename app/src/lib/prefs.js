// Preferences stored on the phone.
//
// Two kinds:
// - Phone settings, shared by whoever uses this phone: text size, read-aloud, SOS triggers,
//   background tracking. (Language, theme and test mode are stored separately.)
// - Personal data, kept separately for each account: quiz badges, insurance assistance
//   number, default trip options, fake-call caller name. → useAccountPrefs()
// Plus `deviceMedical`: a copy of the phone owner's medical ID (the account that last used
// it on this phone) so rescuers can read it without logging in. It is replaced as soon as
// another account logs in on this phone.
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from './auth';

const DEFAULTS = {
  textScale: 1, // 1 | 1.15 | 1.3
  speakAlerts: false,
  shakeSos: false,
  volumeSos: false,
  quickSos: false,
  bgTracking: false,
  accounts: {}, // { [accountKey]: personal data }
  deviceMedical: null, // { owner: userId, data: {...} }
};

export const ACCOUNT_DEFAULTS = {
  badges: [],
  assistanceNumber: '',
  tripOptions: { safeRoute: false, crash: false, plate: false, volunteers: false, record: 'off' },
  fakeCaller: 'Maman',
};

// Read synchronously so the very first screen already uses the right text size.
let initial = DEFAULTS;
try {
  const raw = SecureStore.getItem('prefs');
  if (raw) {
    const saved = JSON.parse(raw);
    // Older versions stored personal data for the whole phone: drop it (it was shared by mistake).
    for (const k of ['medical', 'badges', 'assistanceNumber', 'tripOptions', 'fakeCaller']) delete saved[k];
    initial = { ...DEFAULTS, ...saved };
  }
} catch {
  initial = DEFAULTS;
}

const PrefsContext = createContext({ prefs: initial, setPref: () => {} });

export function PrefsProvider({ children }) {
  const [prefs, setPrefs] = useState(initial);
  useEffect(() => {
    SecureStore.setItemAsync('prefs', JSON.stringify(prefs)).catch(() => {});
  }, [prefs]);
  const value = useMemo(
    () => ({
      prefs,
      setPref: (key, val) => setPrefs((p) => ({ ...p, [key]: typeof val === 'function' ? val(p[key]) : val })),
    }),
    [prefs],
  );
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export const usePrefs = () => useContext(PrefsContext);

// Personal data of the account currently logged in ("guest" when nobody is logged in).
export function useAccountPrefs() {
  const { prefs, setPref } = usePrefs();
  const { user } = useAuth();
  const key = user ? `u${user.id}` : 'guest';
  const acc = { ...ACCOUNT_DEFAULTS, ...(prefs.accounts?.[key] || {}) };
  const setAcc = (k, val) =>
    setPref('accounts', (all = {}) => {
      const cur = { ...ACCOUNT_DEFAULTS, ...(all[key] || {}) };
      return { ...all, [key]: { ...cur, [k]: typeof val === 'function' ? val(cur[k]) : val } };
    });
  return { acc, setAcc, accountKey: key };
}
