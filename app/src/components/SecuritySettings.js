// Settings sections for the new global options (kept compact: each opens only when needed).
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import OfflineMapDownload from './OfflineMapDownload';
import { Button, Card, Divider, Icon, Input, Section, Segmented, Txt } from './ui';
import { put } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { IN_EXPO_GO } from '../lib/native';
import { usePrefs } from '../lib/prefs';
import { colors, makeStyles, space } from '../lib/theme';

function ToggleRow({ icon, color, title, sub, value, onChange, disabled, note }) {
  const s = useStyles();
  const { row } = useI18n();
  return (
    <Pressable onPress={() => !disabled && onChange(!value)} style={[s.row, { flexDirection: row }, disabled && { opacity: 0.55 }]}>
      <Icon name={icon} size={18} color={color} />
      <View style={{ flex: 1 }}>
        <Txt bold color={colors.text}>{title}</Txt>
        {sub ? <Txt size="small">{sub}</Txt> : null}
        {note ? <Txt size="small" color={colors.orange}>{note}</Txt> : null}
      </View>
      <Switch value={!!value} onValueChange={onChange} disabled={disabled} trackColor={{ true: colors.violet, false: colors.surface2 }} thumbColor={colors.white} />
    </Pressable>
  );
}

export default function SecuritySettings() {
  const s = useStyles();
  const { t, row, errorText } = useI18n();
  const { user, updateUser } = useAuth();
  const { prefs, setPref } = usePrefs();
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [duress, setDuress] = useState('');
  const [msg, setMsg] = useState(null);
  const devOnly = IN_EXPO_GO ? t.devBuildOnly : null;

  const savePins = async (disable) => {
    setMsg(null);
    try {
      const r = await put('/me/pins', disable ? { safe_pin: null } : { safe_pin: pin, duress_pin: duress || null });
      updateUser({ ...user, pin_enabled: r.pin_enabled, duress_enabled: r.duress_enabled });
      setPin('');
      setDuress('');
      setPinOpen(false);
      setMsg(disable ? null : t.pinSaved);
    } catch (e) {
      setMsg(errorText(e.code));
    }
  };

  return (
    <>
      <Section title={t.security}>
        <Card padded={false}>
          <Pressable onPress={() => setPinOpen(!pinOpen)} style={[s.row, { flexDirection: row }]}>
            <Icon name="lock" size={18} color={colors.violet} />
            <View style={{ flex: 1 }}>
              <Txt bold color={colors.text}>{t.pinTitle}</Txt>
              <Txt size="small">{user?.pin_enabled ? t.pinSaved : t.pinSub}</Txt>
            </View>
            <Icon name={pinOpen ? 'chevron-up' : 'chevron-down'} color={colors.textMuted} />
          </Pressable>
          {pinOpen && (
            <View style={{ padding: space.l, paddingTop: 0, gap: space.m }}>
              <Txt size="small">{t.pinSub}</Txt>
              <Input value={pin} onChangeText={(v) => setPin(v.replace(/[^0-9]/g, '').slice(0, 8))} keyboardType="number-pad" secureTextEntry placeholder="••••" icon="lock" />
              <Txt size="small" bold color={colors.text}>{t.duressPin}</Txt>
              <Txt size="small">{t.duressSub}</Txt>
              <Input value={duress} onChangeText={(v) => setDuress(v.replace(/[^0-9]/g, '').slice(0, 8))} keyboardType="number-pad" secureTextEntry placeholder="••••" icon="eye-off" />
              <Button title={t.setPin} icon="check" onPress={() => savePins(false)} disabled={pin.length < 4} />
              {user?.pin_enabled && <Button title={t.removePin} variant="ghost" onPress={() => savePins(true)} />}
            </View>
          )}
          {msg ? <Txt size="small" color={colors.green} style={{ paddingHorizontal: space.l, paddingBottom: space.m }}>{msg}</Txt> : null}
          <Divider />
          <ToggleRow icon="smartphone" color={colors.red} title={t.shakeSos} sub={t.shakeSosSub} value={prefs.shakeSos} onChange={(v) => setPref('shakeSos', v)} />
          <Divider />
          <ToggleRow icon="volume-2" color={colors.red} title={t.volumeSos} value={prefs.volumeSos} onChange={(v) => setPref('volumeSos', v)} disabled={IN_EXPO_GO} note={devOnly} />
          <Divider />
          <ToggleRow icon="zap" color={colors.red} title={t.quickSos} value={prefs.quickSos} onChange={(v) => setPref('quickSos', v)} disabled={IN_EXPO_GO} note={devOnly} />
          <Divider />
          <ToggleRow icon="navigation" color={colors.blue} title={t.bgTracking} value={prefs.bgTracking} onChange={(v) => setPref('bgTracking', v)} disabled={IN_EXPO_GO} note={devOnly} />
        </Card>
      </Section>

      <Section title={t.accessibility}>
        <Txt size="small">{t.textSize}</Txt>
        <Segmented
          value={String(prefs.textScale)}
          onChange={(v) => setPref('textScale', Number(v))}
          options={[
            { value: '1', label: t.sizes.normal },
            { value: '1.15', label: t.sizes.large },
            { value: '1.3', label: t.sizes.xlarge },
          ]}
        />
        <Card padded={false}>
          <ToggleRow icon="volume-2" color={colors.violet} title={t.speakAlerts} value={prefs.speakAlerts} onChange={(v) => setPref('speakAlerts', v)} />
        </Card>
      </Section>

      <Section title={t.offlineTitle}>
        <Txt size="small">{t.offlineSub}</Txt>
        <OfflineMapDownload />
      </Section>
    </>
  );
}

const useStyles = makeStyles(() => ({
  row: { alignItems: 'center', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m },
}));
