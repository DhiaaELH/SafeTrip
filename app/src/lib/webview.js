// Safety settings shared by the app's WebViews (the map and the offline map download).
// They only show our own page: no other site can load inside the app, no access to the
// phone's files, no mixed http content, no debugging, no extra windows.
import { API_URL } from './config';

export const lockedWebView = {
  originWhitelist: [API_URL, 'about:*'],
  onShouldStartLoadWithRequest: (r) => r.url === 'about:blank' || r.url.startsWith(API_URL + '/'),
  mixedContentMode: 'never',
  allowFileAccess: false,
  allowFileAccessFromFileURLs: false,
  allowUniversalAccessFromFileURLs: false,
  geolocationEnabled: false,
  thirdPartyCookiesEnabled: false,
  setSupportMultipleWindows: false,
  webviewDebuggingEnabled: false,
};
