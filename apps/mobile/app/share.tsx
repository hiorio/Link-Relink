import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLinkStore } from '@/store/link-store';
import { recordSaveMetric } from '@/observability/save-metrics';

export default function ShareReceiverScreen() {
  const { url, text } = useLocalSearchParams<{ url?: string; text?: string }>();
  const router = useRouter();
  const save = useLinkStore((state) => state.save);
  const started = useRef(false);
  const extensionStartedAt = useRef(performance.now());
  const [state, setState] = useState<'saving' | 'saved' | 'failed'>('saving');

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const value = url ?? text ?? '';
    void save({ rawValue: value, source: 'share_extension' })
      .then((result) => {
        setState('saved');
        recordSaveMetric({
          source: 'share_extension',
          localStorageMs: result.durationMs,
          feedbackMs: performance.now() - extensionStartedAt.current,
        });
        setTimeout(() => router.replace('/(tabs)'), 900);
      })
      .catch(() => setState('failed'));
  }, [router, save, text, url]);

  return (
    <View style={styles.container}>
      {state === 'saving' ? <ActivityIndicator size="large" color="#213D2A" /> : null}
      <Text style={styles.title}>
        {state === 'saving' ? '저장 중…' : state === 'saved' ? '✓ 저장했어요' : '링크를 확인해 주세요'}
      </Text>
      {state === 'saved' ? <Text style={styles.caption}>잠시 후 자동으로 닫힙니다.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F7F7F3', padding: 24 },
  title: { fontSize: 24, fontWeight: '800', color: '#1F3326', marginTop: 18 },
  caption: { color: '#747D77', marginTop: 10 },
});
