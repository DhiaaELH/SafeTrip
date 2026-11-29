// Device preferences (stored on the phone): accessibility, SOS triggers, trip option
// defaults, fake-call caller, assistance number, quiz badges, local medical ID copy.
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

const DEFAULTS = {
  textScale: 1, // 1 | 1.15 | 1.3
  speakAlerts: false,
  shakeSos: false,
  volumeSos: false,
  quickSos: false,
  bgTracking: false,
  tripOptions: { safeRoute: false, crash: false, plate: false, volunteers: false, record: 'off' },
  fakeCaller: 'Maman',
  assistanceNumber: '',
  badges: [], // topic ids with a perfect quiz
  medical: null, // local copy, viewable without logging in
};

// Read synchronously so the very first screen already uses the right text size.
let initial = DEFAULTS;
try {
  const raw = SecureStore.getItem('prefs');
  if (raw) initial = { ...DEFAULTS, ...JSON.parse(raw) };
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
