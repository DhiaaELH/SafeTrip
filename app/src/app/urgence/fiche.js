// Medical ID: blood type, allergies, treatments… Stored on the phone (readable without
// logging in, for rescuers) and, when logged in, on the server so it can be sent to
// the trusted contacts with an alert (if the user allows it).
import { useEffect, useState } from 'react';
import { Linking, Pressable, Switch, View } from 'react-native';
import { Button, Card, Divider, Header, IconTile, Input, Row, Screen, Txt } from '../../components/ui';
import { get, put } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { usePrefs } from '../../lib/prefs';
import { colors, makeStyles, radius, space } from '../../lib/theme';

const FIELDS = ['blood', 'allergies', 'medications', 'conditions', 'notes', 'emergency_name', 'emergency_phone'];
const ICONS = { blood: 'droplet', allergies: 'alert-circle', medications: 'package', conditions: 'activity', notes: 'file-text', emergency_name: 'user', emergency_phone: 'phone' };

export default function MedicalId() {
  const s = useStyles();
  const { t, row } = useI18n();
  const { user } = useAuth();
  const { prefs, setPref } = usePrefs();
  // Logged in: only this account's data (never another account's local copy).
  // Logged out: the phone owner's copy, for rescuers.
  const local = prefs.deviceMedical;
  const [med, setMed] = useState(user ? (local?.owner === user.id ? local.data : {}) : local?.data || {});
  const [share, setShare] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    get('/me/medical')
      .then((r) => {
        const data = r.medical || {};
        setMed(data);
        setPref('deviceMedical', { owner: user.id, data });
        setShare(r.share);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const save = async () => {
    setBusy(true);
    setPref('deviceMedical', { owner: user ? user.id : local?.owner ?? null, data: med });
    if (user) await put('/me/medical', { medical: med, share }).catch(() => {});
    setBusy(false);
    setEditing(false);
  };

  const filled = FIELDS.filter((f) => med[f]);

  return (
    <Screen
      header={<Header title={t.medicalTitle} subtitle={t.medicalHint} back />}
      footer={editing ? <Button title={t.save} icon="check" onPress={save} loading={busy} /> : <Button title={t.edit} icon="edit-2" variant="secondary" onPress={() => setEditing(true)} />}
    >
      {editing ? (
        <View style={{ gap: space.l }}>
          {FIELDS.map((f) => (
            <Input
              key={f}
              label={t.medical[f]}
              value={med[f] || ''}
              onChangeText={(v) => setMed({ ...med, [f]: v })}
              icon={ICONS[f]}
              multiline={['allergies', 'medications', 'conditions', 'notes'].includes(f)}
              keyboardType={f === 'emergency_phone' ? 'phone-pad' : 'default'}
            />
          ))}
          {user && (
            <Pressable onPress={() => setShare(!share)} style={[s.option, { flexDirection: row }]}>
              <Txt bold color={colors.text} style={{ flex: 1 }}>{t.shareMedical}</Txt>
              <Switch value={share} onValueChange={setShare} trackColor={{ true: colors.violet, false: colors.surface2 }} thumbColor={colors.white} />
            </Pressable>
          )}
        </View>
      ) : filled.length === 0 ? (
        <Card>
          <Row>
            <IconTile name="file-text" color={colors.violet} />
            <Txt style={{ flex: 1 }}>{t.medicalEmpty}</Txt>
          </Row>
        </Card>
      ) : (
        <Card notch padded={false}>
          {med.blood ? (
            <View style={s.bloodRow}>
              <Txt size="small" color="rgba(255,255,255,0.85)">{t.medical.blood}</Txt>
              <Txt size="hero" bold color={colors.white}>{med.blood}</Txt>
            </View>
          ) : null}
          {filled
            .filter((f) => f !== 'blood')
            .map((f, i) => (
              <View key={f}>
                {i > 0 && <Divider />}
                <Pressable
                  disabled={f !== 'emergency_phone'}
                  onPress={() => Linking.openURL(`tel:${String(med[f]).replace(/[^+0-9]/g, '')}`)}
                  style={[s.item, { flexDirection: row }]}
                >
                  <IconTile name={ICONS[f]} color={f.startsWith('emergency') ? colors.green : colors.red} size={36} />
                  <View style={{ flex: 1 }}>
                    <Txt size="small">{t.medical[f]}</Txt>
                    <Txt bold color={colors.text}>{med[f]}</Txt>
                  </View>
                </Pressable>
              </View>
            ))}
        </Card>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  option: { alignItems: 'center', gap: space.m, padding: space.l, borderRadius: radius.l, backgroundColor: c.surface },
  bloodRow: { padding: space.l, backgroundColor: c.red, borderTopRightRadius: radius.l, borderTopLeftRadius: radius.notch },
  item: { alignItems: 'center', gap: space.m, padding: space.l },
}));
