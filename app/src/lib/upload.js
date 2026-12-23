// Upload a photo / audio / video file to a trip (taxi plate, alert recording…).
import { currentBase, getToken, post } from './api';
import { openFile } from './links';

export async function uploadMedia(tripId, uri, kind, mime) {
  const file = await fetch(uri);
  const blob = await file.blob();
  const res = await fetch(`${currentBase()}/trips/${tripId}/media?kind=${kind}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': mime },
    body: blob,
  });
  if (!res.ok) throw new Error('upload ' + res.status);
  return res.json();
}

// Opens a recording in the phone's browser / player. The server gives a link signed for this
// one file, valid 5 minutes: the session token never appears in a URL.
export async function openMedia(id) {
  const { path } = await post(`/media/${id}/link`);
  await openFile(currentBase() + path);
}
