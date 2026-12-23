// Emergency hub: quick calls, then every emergency tool. Works without an account.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Header, Icon, IconTile, Row, Screen, Txt } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { KEYWORDS } from '../../lib/firstaid';
import { useI18n } from '../../lib/i18n';
import { SpeechRecognition } from '../../lib/native';
import { colors, glow, makeStyles, radius, space } from '../../lib/theme';
import { callNumber } from '../../lib/links';

const QUICK = [
  { num: '190', key: 'samu', icon: 'plus-square' },
  { num: '197', key: 'police', icon: 'shield' },
  { num: '198', key: 'civil', icon: 'truck' },
];

export default function EmergencyHub() {
  const s = useStyles();
  const { t, row } = useI18n();
  const { user } = useAuth();
  const [listening, setListening] = useState(false);

  const TILES = [
    { href: '/urgence/guide', icon: 'book-open', color: colors.red, label: t.hub.guide },
    { href: '/urgence/rcp', icon: 'heart', color: colors.pink, label: t.hub.cpr },
    { href: '/urgence/numeros', icon: 'phone-call', color: colors.blue, label: t.hub.numbers },
    { href: '/urgence/fiche', icon: 'file-text', color: colors.violet, label: t.hub.medical },
    { href: '/urgence/proximite', icon: 'map-pin', color: colors.green, label: t.hub.nearby },
    { href: '/urgence/constat', icon: 'clipboard', color: colors.orange, label: t.hub.report },
    { href: '/urgence/panne', icon: 'tool', color: colors.orange, label: t.hub.breakdown },
    { href: '/urgence/faux-appel', icon: 'phone-incoming', color: colors.blue, label: t.hub.fakeCall },
    { href: '/urgence/quiz', icon: 'award', color: colors.violet, label: t.hub.quiz },
    ...(user ? [{ href: '/urgence/benevole', icon: 'users', color: colors.green, label: t.hub.volunteer }] : []),
  ];

  // Voice command (installed app only): listen, then open the matching first-aid topic.
  const listen = async () => {
    if (!SpeechRecognition) return;
    const mod = SpeechRecognition.ExpoSpeechRecognitionModule;
    const perm = await mod.requestPermissionsAsync();
    if (!perm.granted) return;
    setListening(true);
    const sub = mod.addListener('result', (e) => {
      const said = (e.results?.[0]?.transcript || '').toLowerCase();
      const hit = Object.entries(KEYWORDS).find(([, words]) => words.some((w) => said.includes(w)));
      if (hit && e.isFinal !== false) {
        sub.remove();
        mod.stop();
        setListening(false);
        router.push(`/urgence/guide/${hit[0]}`);
      }
    });
    const end = mod.addListener('end', () => {
      setListening(false);
      sub.remove();
      end.remove();
    });
    mod.start({ lang: 'fr-FR', interimResults: true, continuous: false });
  };

  return (
    <Screen header={<Header title={t.emergency} subtitle={t.emergencySub} back />}>
      {/* Quick calls */}
      <LinearGradient colors={[colors.red, '#C21E4A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.callCard, glow(colors.red, 0.7)]}>
        <Row gap={space.s}>
          {QUICK.map((q) => (
            <Pressable key={q.num} onPress={() => callNumber(q.num)} style={s.callBtn} accessibilityRole="button" accessibilityLabel={t.callNum(q.num)}>
              <Icon name={q.icon} size={20} color={colors.white} />
              <Txt size="title" bold color={colors.white} center>{q.num}</Txt>
              <Txt size="small" color="rgba(255,255,255,0.85)" center numberOfLines={1}>{t.num[q.key].split(' – ')[0]}</Txt>
            </Pressable>
          ))}
        </Row>
      </LinearGradient>

      {/* Voice command */}
      <Pressable onPress={listen} disabled={!SpeechRecognition} style={[s.voice, { flexDirection: row }, !SpeechRecognition && { opacity: 0.55 }]} accessibilityRole="button">
        <IconTile name={listening ? 'radio' : 'mic'} color={colors.violet} size={40} />
        <View style={{ flex: 1 }}>
          <Txt bold color={colors.text}>{listening ? t.listening : t.voiceCmd}</Txt>
          <Txt size="small">{SpeechRecognition ? t.voiceHint : t.devBuildOnly}</Txt>
        </View>
      </Pressable>

      {/* Tools */}
      <View style={[s.grid, { flexDirection: row }]}>
        {TILES.map((tile) => (
          <Pressable key={tile.href} onPress={() => router.push(tile.href)} style={({ pressed }) => [s.tile, pressed && { transform: [{ scale: 0.97 }] }]} accessibilityRole="button">
            <IconTile name={tile.icon} color={tile.color} size={44} />
            <Txt bold color={colors.text} style={{ marginTop: space.m }} numberOfLines={2}>{tile.label}</Txt>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  callCard: { borderRadius: radius.xl, borderTopLeftRadius: radius.notch, padding: space.m },
  callBtn: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.m, borderRadius: radius.l, backgroundColor: 'rgba(255,255,255,0.16)' },
  voice: { marginTop: space.l, alignItems: 'center', gap: space.m, padding: space.m, borderRadius: radius.l, backgroundColor: c.surface },
  grid: { marginTop: space.l, flexWrap: 'wrap', gap: space.m },
  tile: { flexBasis: '47%', flexGrow: 1, minHeight: 120, padding: space.l, borderRadius: radius.l, backgroundColor: c.surface },
}));
