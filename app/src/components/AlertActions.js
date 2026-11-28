// What the traveller can do once an alert has gone out:
// also warn by SMS (works without internet), call the police, or say "I'm safe now".
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import * as SMS from 'expo-sms';
import { Button, Card, Divider, Icon, Row, Txt } from './ui';
import { useAuth } from '../lib/auth';
import { EMERGENCY_NUMBER } from '../lib/config';
import { useI18n } from '../lib/i18n';
import { colors, space } from '../lib/theme';

export async function sendAlertSms(trip, name, t, pos) {
  const phones = (trip?.contacts || []).map((c) => c.phone).filter(Boolean);
  if (!phones.length || !(await SMS.isAvailableAsync())) return false;
  let body = t.smsBody(name, trip.share_url);
  if (pos) body += ` (GPS ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)})`;
  await SMS.sendSMSAsync(phones, body);
  return true;
}

export default function AlertActions({ trip, pos, onSafe, autoSms = false }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const smsOpened = useRef(false);

  useEffect(() => {
    if (autoSms && trip && !smsOpened.current) {
      smsOpened.current = true;
      sendAlertSms(trip, user?.name || '', t, pos).catch(() => {});
    }
  }, [autoSms, trip, user, t, pos]);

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
                  <Icon name={inApp ? 'check-circle' : 'message-square'} color={inApp ? colors.green : colors.orange} />
                  <View style={{ flex: 1 }}>
                    <Txt bold color={colors.text}>{c.name}</Txt>
                    <Txt size="small">{inApp ? t.notifiedInApp : t.viaSms}</Txt>
                  </View>
                </Row>
              </View>
            );
          })}
        </Card>
      ) : null}
      <Button title={t.sendSms} icon="message-square" variant="secondary" onPress={() => sendAlertSms(trip, user?.name || '', t, pos)} />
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
