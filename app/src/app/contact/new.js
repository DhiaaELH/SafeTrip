import { useState } from 'react';
import { router } from 'expo-router';
import { Button, ErrorBox, Header, Input, Screen, Txt } from '../../components/ui';
import { post } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { colors, space } from '../../lib/theme';
import { View } from 'react-native';

export default function NewContact() {
  const { t, errorText } = useI18n();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      await post('/contacts', { name: name.trim(), phone: phone.trim() || undefined, email: email.trim() || undefined });
      router.back();
    } catch (e) {
      setError(errorText(e.code));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header={<Header title={t.addContact} back />}
      footer={<Button title={t.save} icon="check" onPress={save} loading={busy} disabled={!name.trim() || (!phone.trim() && !email.trim())} />}
    >
      <View style={{ gap: space.l }}>
        <Input label={t.name} value={name} onChangeText={setName} autoFocus icon="user" placeholder="Sana" />
        <Input label={t.phone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" icon="phone" placeholder="+216 ..." />
        <Input
          label={t.email}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          icon="at-sign"
          hint={t.contactEmailHint}
        />
        <Txt size="small" color={colors.textFaint}>{t.phoneOrEmail}</Txt>
        <ErrorBox text={error} />
      </View>
    </Screen>
  );
}
