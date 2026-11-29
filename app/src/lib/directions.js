// Open turn-by-turn directions in the phone's map app.
import { Linking } from 'react-native';

export function openDirections(lat, lng, label) {
  const q = encodeURIComponent(label || `${lat},${lng}`);
  Linking.openURL(`geo:${lat},${lng}?q=${lat},${lng}(${q})`).catch(() =>
    Linking.openURL(`https://www.openstreetmap.org/directions?route=;${lat},${lng}`),
  );
}
