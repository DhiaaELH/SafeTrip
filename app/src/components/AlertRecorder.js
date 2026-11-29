// Records audio (45 s) or video (30 s) when an alert goes out, if the traveller chose it
// for this trip, then sends the file to the trusted contacts.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { Icon, Row, Txt } from './ui';
import { useI18n } from '../lib/i18n';
import { uploadMedia } from '../lib/upload';
import { colors, makeStyles, radius, space } from '../lib/theme';

function Status({ state }) {
  const { t } = useI18n();
  if (state === 'idle') return null;
  return (
    <Row gap={space.s} justify="center" style={{ marginVertical: space.s }}>
      <Icon name={state === 'sent' ? 'check-circle' : 'mic'} size={16} color={state === 'sent' ? colors.green : colors.red} />
      <Txt size="small" bold color={colors.text}>{state === 'sent' ? t.recordingSent : t.recording}</Txt>
    </Row>
  );
}

function AudioRecorder({ tripId }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [state, setState] = useState('idle');
  useEffect(() => {
    let timer;
    let cancelled = false;
    (async () => {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted || cancelled) return;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setState('recording');
      timer = setTimeout(async () => {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
        if (recorder.uri) {
          await uploadMedia(tripId, recorder.uri, 'audio', 'audio/mp4').catch(() => {});
          setState('sent');
        }
      }, 45000);
    })().catch(() => setState('idle'));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId]);
  return <Status state={state} />;
}

function VideoRecorder({ tripId }) {
  const s = useStyles();
  const cam = useRef(null);
  const [camPerm, askCam] = useCameraPermissions();
  const [micPerm, askMic] = useMicrophonePermissions();
  const [state, setState] = useState('idle');
  const started = useRef(false);

  useEffect(() => {
    if (!camPerm?.granted) askCam();
    if (!micPerm?.granted) askMic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onReady = async () => {
    if (started.current || !cam.current) return;
    started.current = true;
    setState('recording');
    try {
      const video = await cam.current.recordAsync({ maxDuration: 30 });
      if (video?.uri) {
        await uploadMedia(tripId, video.uri, 'video', 'video/mp4');
        setState('sent');
      }
    } catch {
      setState('idle');
    }
  };

  if (!camPerm?.granted || !micPerm?.granted) return null;
  return (
    <View>
      {state !== 'sent' && (
        <View style={s.preview}>
          <CameraView ref={cam} style={{ flex: 1 }} mode="video" facing="back" onCameraReady={onReady} />
        </View>
      )}
      <Status state={state} />
    </View>
  );
}

export default function AlertRecorder({ tripId, mode }) {
  if (!tripId || !mode || mode === 'off') return null;
  return mode === 'video' ? <VideoRecorder tripId={tripId} /> : <AudioRecorder tripId={tripId} />;
}

const useStyles = makeStyles(() => ({
  preview: { alignSelf: 'center', width: 120, height: 160, borderRadius: radius.m, overflow: 'hidden', marginVertical: space.s },
}));
