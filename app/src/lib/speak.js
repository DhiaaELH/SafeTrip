// Read text aloud in the app language (works offline with the phone's voices).
import * as Speech from 'expo-speech';

const VOICE_LANG = { fr: 'fr-FR', ar: 'ar', en: 'en-GB' };

export function say(text, lang = 'fr', opts = {}) {
  Speech.stop();
  Speech.speak(text, { language: VOICE_LANG[lang] || 'fr-FR', rate: 0.95, ...opts });
}
export const stopSpeaking = () => Speech.stop();
