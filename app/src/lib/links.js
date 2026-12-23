// The only two ways the app opens something outside itself. Every phone number and every link
// goes through here, so a value coming from the server or from the map data can never open
// another application (MobSF: "dynamic URL passed to Linking.openURL").
import { Linking } from 'react-native';
import { DIRECT_URL, RELAY_URL } from './config';
import { isOurFile, phoneUrl } from './links-rules';

export function callNumber(number) {
  const url = phoneUrl(number);
  if (url) Linking.openURL(url).catch(() => {});
}

// A recording or a photo, on our own servers and over https only.
export async function openFile(url) {
  if (!isOurFile(url, [RELAY_URL, DIRECT_URL])) throw new Error('lien_refuse');
  await Linking.openURL(url);
}
