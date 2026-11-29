// Asks for the "I'm OK" code when the user has set one. The duress code is accepted
// here too and looks exactly the same (the server silently alerts the contacts).
import { useEffect, useState } from 'react';
import { Modal, Pressable, TextInput, View } from 'react-native';
import { Button, Txt } from './ui';
import { useI18n } from '../lib/i18n';
import { font, makeStyles, radius, space } from '../lib/theme';

export default function PinModal({ visible, onSubmit, onCancel, error }) {
  const s = useStyles();
  const { t } = useI18n();
  const [pin, setPin] = useState('');
  useEffect(() => {
    if (visible) setPin('');
  }, [visible]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={s.backdrop} onPress={onCancel} />
      <View style={s.card}>
        <Txt size="title" bold center>{t.enterPin}</Txt>
        <TextInput
          value={pin}
          onChangeText={(v) => setPin(v.replace(/[^0-9]/g, '').slice(0, 8))}
          keyboardType="number-pad"
          secureTextEntry
          autoFocus
          style={s.input}
          onSubmitEditing={() => pin.length >= 4 && onSubmit(pin)}
        />
        {error ? <Txt size="small" color="#EE3E5C" center>{error}</Txt> : null}
        <Button title={t.confirm} icon="check" onPress={() => onSubmit(pin)} disabled={pin.length < 4} style={{ marginTop: space.l }} />
        <Button title={t.cancel} variant="ghost" onPress={onCancel} style={{ marginTop: space.s }} />
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  backdrop: { ...{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, backgroundColor: 'rgba(0,0,0,0.5)' },
  card: { marginTop: '35%', marginHorizontal: space.xl, padding: space.xl, borderRadius: radius.xl, backgroundColor: c.bg },
  input: { marginTop: space.l, height: 64, borderRadius: radius.m, backgroundColor: c.surface, color: c.text, fontSize: 28, letterSpacing: 12, textAlign: 'center', fontFamily: font.bold },
}));
