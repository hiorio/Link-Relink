import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: '#213D2A' }}>
      <Tabs.Screen
        name="index"
        options={{ title: '링크함', headerTitle: '최근 저장' }}
      />
    </Tabs>
  );
}
