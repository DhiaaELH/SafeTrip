// What the traveller sees once an alert has gone out: who received the SOS
// message in SafeTrip, a button to call the police, and "I'm safe now".
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Button, Card, Divider, Icon, Row, Txt } from './ui';
import { EMERGENCY_NUMBER } from '../lib/config';
import { useI18n } from '../lib/i18n';
import { colors, space, useTheme } from '../lib/theme';

export default function AlertActions({ trip, onSafe }) {
  useTheme();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);

  return (
    <View style={{ gap: space.m }}>
      {trip?.contacts?.length ? (
        <Card padded={false}>
          {trip.contacts.map((c, i) => {
            const inApp = c.has_account && c.status === 'ACCEPTEE';
            return (
              <View key={c.id}>
                {i > 0 && <Divider />}
                <Row style={{ padding: space.l }}>
                  <Icon name={inApp ? 'check-circle' : 'alert-circle'} color={inApp ? colors.green : colors.orange} />
                  <View style={{ flex: 1 }}>
                    <Txt bold color={colors.text}>{c.name}</Txt>
                    <Txt size="small">{inApp ? t.notifiedInApp : c.has_account ? t.contactStatus[c.status] : t.noAccountYet}</Txt>
                  </View>
                </Row>
              </View>
            );
          })}
        </Card>
      ) : null}
      <Button title={t.call197} icon="phone" variant="danger" onPress={() => Linking.openURL(`tel:${EMERGENCY_NUMBER}`)} />
      {onSafe && (
        <Button
          title={t.imSafeNow}
          icon="check-circle"
          variant="safe"
          loading={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await onSafe();
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
      <Txt size="small" center color={colors.textFaint}>{t.noAuthorities}</Txt>
    </View>
  );
}
