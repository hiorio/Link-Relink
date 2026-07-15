import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity } from 'react-native';
import { useLinkStore } from '@/store/link-store';
import { recordSaveMetric } from '@/observability/save-metrics';

export default function NewLinkScreen() {
  const router = useRouter();
  const save = useLinkStore((state) => state.save);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving) return;
    const startedAt = performance.now();
    setSaving(true);
    try {
      const result = await save({ rawValue: value, source: 'in_app' });
      if (__DEV__ && result.durationMs > 500) {
        console.warn('[local-save-budget-exceeded]', { durationMs: Math.round(result.durationMs) });
      }
      recordSaveMetric({
        source: 'in_app',
        localStorageMs: result.durationMs,
        feedbackMs: performance.now() - startedAt,
      });
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('저장할 수 없어요', error instanceof Error ? error.message : '링크를 확인해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <Text style={styles.label}>URL</Text>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        keyboardType="url"
        placeholder="https://"
        style={styles.input}
        value={value}
        onChangeText={setValue}
        onSubmitEditing={() => void submit()}
      />
      <TouchableOpacity disabled={saving} style={[styles.button, saving && styles.disabled]} onPress={() => void submit()}>
        <Text style={styles.buttonText}>{saving ? '저장 중…' : '그냥 저장'}</Text>
      </TouchableOpacity>
      <Text style={styles.help}>제목이나 폴더는 나중에 정리할 수 있어요.</Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F3', padding: 20, paddingTop: 40 },
  label: { color: '#465149', fontWeight: '700', marginBottom: 10 },
  input: { backgroundColor: 'white', borderWidth: 1, borderColor: '#DDE1DB', borderRadius: 14, padding: 16, fontSize: 16 },
  button: { backgroundColor: '#213D2A', borderRadius: 14, padding: 17, alignItems: 'center', marginTop: 14 },
  disabled: { opacity: 0.65 },
  buttonText: { color: 'white', fontSize: 17, fontWeight: '700' },
  help: { color: '#858C87', marginTop: 14, textAlign: 'center' },
});
