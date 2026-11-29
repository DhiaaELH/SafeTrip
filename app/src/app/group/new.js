// Create a group trip: a name and the contacts (with an account) to invite.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Button, ErrorBox, Header, Icon, Input, Row, Screen, Section, Txt } from '../../components/ui';
import { post } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useData } from '../../lib/useData';
import { colors, makeStyles, radius, space } from '../../lib/theme';

export default function NewGroup() {
  const s = useStyles();
  const { t, errorText } = useI18n();
  const contacts = useData('/contacts');
  const [name, setName] = useState('');
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const list = (contacts.data?.contacts || []).filter((c) => c.has_account && c.status === 'ACCEPTEE');

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await post('/groups', { name: name.trim(), contact_ids: picked });
      router.replace(`/group/${r.group.id}`);
    } catch (e) {
      setError(errorText(e.code));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<Header title={t.newGroup} back />} footer={<Button title={t.createGroup} icon="users" onPress={create} loading={busy} disabled={!name.trim() || !picked.length} />}>
      <Input label={t.groupName} value={name} onChangeText={setName} icon="users" autoFocus />
      <Section title={t.shareWith}>
        <Row wrap gap={space.m}>
          {list.map((c) => {
            const on = picked.includes(c.id);
            return (
              <Pressable key={c.id} onPress={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])} style={[s.person, on && s.personOn]}>
                <View>
                  <Avatar name={c.name} size={44} color={on ? colors.violet : '#8A88A0'} />
                  {on && (
                    <View style={s.check}>
                      <Icon name="check" size={12} color={colors.white} />
                    </View>
                  )}
                </View>
                <Txt size="small" bold color={on ? colors.text : colors.textMuted} numberOfLines={1} center>{c.name.split(' ')[0]}</Txt>
              </Pressable>
            );
          })}
        </Row>
        {list.length === 0 && !contacts.loading && <Txt size="small">{t.noContacts}</Txt>}
      </Section>
      <ErrorBox text={error} />
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  person: { width: 76, alignItems: 'center', gap: space.xs, paddingVertical: space.m, borderRadius: radius.l, backgroundColor: c.surface, borderWidth: 1.5, borderColor: 'transparent' },
  personOn: { borderColor: c.violet },
  check: { position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: c.violet, borderWidth: 2, borderColor: c.surface, alignItems: 'center', justifyContent: 'center' },
}));
