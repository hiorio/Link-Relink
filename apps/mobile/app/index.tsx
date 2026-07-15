import * as SecureStore from 'expo-secure-store';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const STARTED_KEY = 'onboarding.started';

export default function WelcomeScreen() {
  const router = useRouter();
  const [started, setStarted] = useState<boolean | null>(null);

  useEffect(() => {
    void SecureStore.getItemAsync(STARTED_KEY).then((value) => setStarted(value === 'true'));
  }, []);

  if (started === null) {
    return <ActivityIndicator style={styles.loading} />;
  }
  if (started) {
    return <Redirect href="/(tabs)" />;
  }

  const start = async () => {
    await SecureStore.setItemAsync(STARTED_KEY, 'true');
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.copy}>
        <Text style={styles.eyebrow}>저장은 즉시, 꺼낼 때는 바로</Text>
        <Text style={styles.title}>나중에 볼 링크를{`\n`}잃어버리지 마세요.</Text>
        <Text style={styles.body}>가입 없이 바로 시작할 수 있어요.</Text>
      </View>
      <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => void start()}>
        <Text style={styles.buttonText}>시작하기</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1 },
  container: { flex: 1, padding: 24, justifyContent: 'space-between', backgroundColor: '#F7F7F3' },
  copy: { marginTop: 100 },
  eyebrow: { color: '#4D6655', fontSize: 15, fontWeight: '700', marginBottom: 18 },
  title: { color: '#172019', fontSize: 36, lineHeight: 46, fontWeight: '800' },
  body: { color: '#657069', fontSize: 17, marginTop: 18 },
  button: { backgroundColor: '#213D2A', borderRadius: 16, padding: 18, alignItems: 'center', marginBottom: 16 },
  buttonText: { color: 'white', fontSize: 17, fontWeight: '700' },
});
