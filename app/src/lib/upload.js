// Upload a photo / audio / video file to a trip (taxi plate, alert recording…).
import { API_URL } from './config';
import { getToken } from './api';

export async function uploadMedia(tripId, uri, kind, mime) {
  const file = await fetch(uri);
  const blob = await file.blob();
  const res = await fetch(`${API_URL}/trips/${tripId}/media?kind=${kind}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': mime },
    body: blob,
  });
  if (!res.ok) throw new Error('upload ' + res.status);
  return res.json();
}

// URL to open a trip media file in a browser / player (the session token is in the query).
export const mediaUrl = (id) => `${API_URL}/media/${id}?token=${encodeURIComponent(getToken() || '')}`;
