import { useRouter } from 'expo-router';
import { Linking, StyleSheet, Text, TouchableOpacity, View, FlatList, RefreshControl } from 'react-native';
import type { LocalLinkCard } from '@/local/types';
import { useLinkStore } from '@/store/link-store';

export default function RecentLinksScreen() {
  const router = useRouter();
  const cards = useLinkStore((state) => state.cards);
  const initialized = useLinkStore((state) => state.initialized);
  const syncing = useLinkStore((state) => state.syncing);
  const synchronize = useLinkStore((state) => state.synchronize);

  return (
    <View style={styles.container}>
      <FlatList
        data={cards.slice(0, 20)}
        keyExtractor={(item) => item.cacheId}
        contentContainerStyle={cards.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void synchronize()} />}
        ListHeaderComponent={
          <TouchableOpacity style={styles.saveButton} onPress={() => router.push('/link/new')}>
            <Text style={styles.saveButtonText}>＋ URL 붙여넣어 저장</Text>
          </TouchableOpacity>
        }
        ListEmptyComponent={
          initialized ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>아직 저장한 링크가 없어요.</Text>
              <Text style={styles.emptyBody}>첫 링크를 저장하면 여기에 바로 나타납니다.</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => <ItemCard card={item} />}
      />
    </View>
  );
}

function ItemCard({ card }: { card: LocalLinkCard }) {
  return (
    <TouchableOpacity
      accessibilityRole="link"
      style={styles.card}
      onPress={() => void Linking.openURL(card.originalUrl)}
    >
      <LinkCardContent card={card} />
      <Text style={styles.date}>{formatDate(card.savedAt)}</Text>
    </TouchableOpacity>
  );
}

function LinkCardContent({ card }: { card: LocalLinkCard }) {
  return (
    <>
      <View style={styles.cardHeader}>
        <Text numberOfLines={1} style={styles.domain}>{card.domain}</Text>
        {card.syncStatus !== 'SYNCED' ? (
          <Text style={styles.syncState}>{card.syncStatus === 'FAILED' ? '동기화 확인 필요' : '저장됨 · 동기화 중'}</Text>
        ) : null}
      </View>
      <Text numberOfLines={2} style={styles.cardTitle}>
        {card.title ?? readablePath(card.originalUrl)}
      </Text>
    </>
  );
}

function readablePath(value: string): string {
  try {
    const url = new URL(value);
    return decodeURIComponent(url.pathname === '/' ? value : url.pathname);
  } catch {
    return value;
  }
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F3' },
  list: { padding: 16, gap: 12 },
  emptyContainer: { flexGrow: 1, padding: 16 },
  saveButton: { backgroundColor: '#213D2A', padding: 16, borderRadius: 14, marginBottom: 8 },
  saveButtonText: { color: 'white', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 80 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#253129' },
  emptyBody: { color: '#778079', marginTop: 8, textAlign: 'center' },
  card: { backgroundColor: 'white', borderRadius: 16, padding: 17, borderWidth: 1, borderColor: '#E6E8E3' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  domain: { color: '#55705E', fontWeight: '700', flex: 1 },
  syncState: { color: '#8B7654', fontSize: 12 },
  cardTitle: { color: '#18221B', fontSize: 17, lineHeight: 24, fontWeight: '700', marginTop: 10 },
  date: { color: '#8A918C', fontSize: 12, marginTop: 13 },
});
