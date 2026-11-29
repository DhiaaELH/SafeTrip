// Bottom panel to report a dangerous place at the current position.
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Input, Row, Txt } from './ui';
import { post } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { colors, makeStyles, radius, space, tint } from '../lib/theme';

export const ZONE_COLORS = { eclairage: '#F08C00', agression: '#EE3E5C', accident: '#EE3E5C', route: '#F08C00', inondation: '#3D6CF5', autre: '#7C3AED' };

export default function ZoneReport({ visible, onClose, position, onSent }) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { t, errorText } = useI18n();
  const [type, setType] = useState('eclairage');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const send = async () => {
    if (!position) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await post('/zones', { type, comment: comment.trim() || undefined, lat: position.lat, lng: position.lng });
      setMsg(t.zoneSent);
      setComment('');
      onSent?.(r.zone);
      setTimeout(onClose, 900);
    } catch (e) {
      setMsg(errorText(e.code));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, space.l) }]}>
        <View style={s.handle} />
        <Txt size="title" bold>{t.reportZone}</Txt>
        <Txt size="small">{t.zoneHere}</Txt>
        <Row wrap gap={space.s} style={{ marginTop: space.l }}>
          {Object.keys(t.zoneTypes).map((k) => {
            const on = type === k;
            return (
              <Pressable key={k} onPress={() => setType(k)} style={[s.chip, { backgroundColor: on ? ZONE_COLORS[k] : tint(ZONE_COLORS[k], 0.12) }]}>
                <Txt size="small" bold color={on ? colors.white : ZONE_COLORS[k]}>{t.zoneTypes[k]}</Txt>
              </Pressable>
            );
          })}
        </Row>
        <Input style={{ marginTop: space.l }} value={comment} onChangeText={setComment} placeholder={t.zoneComment} maxLength={200} />
        {msg ? <Txt size="small" color={colors.green} style={{ marginTop: space.s }}>{msg}</Txt> : null}
        <Button title={t.reportZone} icon="flag" onPress={send} loading={busy} disabled={!position} style={{ marginTop: space.l }} />
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { padding: space.xl, paddingTop: space.m, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, backgroundColor: c.bg },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.surface2, marginBottom: space.l },
  chip: { height: 36, paddingHorizontal: space.m, borderRadius: radius.pill, justifyContent: 'center' },
}));
