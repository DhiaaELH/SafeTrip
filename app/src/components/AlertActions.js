// What the traveller sees once an alert has gone out: who received the SOS
// message in SafeTrip, a button to call the police, and "I'm safe now".
import { useState } from 'react';
import { View } from 'react-native';
import AlertRecorder from './AlertRecorder';
import PinModal from './PinModal';
import { Button, Card, Divider, Icon, Row, Txt } from './ui';
import { useAuth } from '../lib/auth';
import { EMERGENCY_NUMBER } from '../lib/config';
import { useI18n } from '../lib/i18n';
import { colors, space, useTheme } from '../lib/theme';
import { callNumber } from '../lib/links';

export default function AlertActions({ trip, onSafe }) {
  useTheme();
  const { t } = useI18n();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [pinAsk, setPinAsk] = useState(false);
  const [pinError, setPinError] = useState(null);

  const safe = async (pin) => {
    setBusy(true);
    try {
      await onSafe(pin);
      setPinAsk(false);
      setPinError(null);
    } catch (e) {
      setPinError(t.errors[e.code] || t.errors.generic);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: space.m }}>
      {/* Audio / video recording if chosen for this trip */}
      <AlertRecorder tripId={trip?.id} mode={trip?.options?.record} />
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
      <Button title={t.call197} icon="phone" variant="danger" onPress={() => callNumber(EMERGENCY_NUMBER)} />
      {onSafe && (
        <Button
          title={t.imSafeNow}
          icon="check-circle"
          variant="safe"
          loading={busy}
          onPress={() => (user?.pin_enabled ? setPinAsk(true) : safe())}
        />
      )}
      <PinModal visible={pinAsk} error={pinError} onCancel={() => { setPinAsk(false); setPinError(null); }} onSubmit={safe} />
      <Txt size="small" center color={colors.textFaint}>{t.noAuthorities}</Txt>
    </View>
  );
}
