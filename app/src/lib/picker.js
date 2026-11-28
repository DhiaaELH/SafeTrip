// Opens the map picker screen and hands the chosen place back to the caller.
import { router } from 'expo-router';

let pending = null;

// kind: 'start' | 'dest'; center: where the map opens.
export function openPicker({ kind, center }, onPick) {
  pending = onPick;
  router.push({
    pathname: '/pick',
    params: { kind, ...(center ? { lat: String(center.lat), lng: String(center.lng) } : {}) },
  });
}

export function deliverPick(place) {
  const cb = pending;
  pending = null;
  cb?.(place);
}
