import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Visit } from '../types/visit';
import { useTodayVisits } from '../hooks/useTodayVisits';
import { RootStackParamList } from '../../App';

type Props = NativeStackScreenProps<RootStackParamList, 'TodayVisits'>;
const statusLabels = {
  pending: 'Pending sync',
  syncing: 'Syncing…',
  synced: 'Synced',
  failed: 'Sync failed',
};

export default function TodayVisitsScreen({ navigation }: Props) {
  const { visits, loading, error, refreshing, reload, retry } =
    useTodayVisits();
  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );
  return (
    <View style={styles.page}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>FIELD LOG</Text>
          <Text style={styles.title}>Today’s visits</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          style={styles.addButton}
          onPress={() => navigation.navigate('AddVisit')}
        >
          <Text style={styles.addText}>+ Add visit</Text>
        </Pressable>
      </View>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#126b57" />
          <Text style={styles.muted}>Loading visits…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
          <Pressable onPress={reload}>
            <Text style={styles.action}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={visits}
          keyExtractor={item => item.id}
          contentContainerStyle={visits.length ? styles.list : styles.emptyList}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={reload}
              tintColor="#126b57"
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>No visits yet</Text>
              <Text style={styles.muted}>
                Add your first shop visit for today.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <VisitCard visit={item} onRetry={() => retry(item)} />
          )}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

function VisitCard({ visit, onRetry }: { visit: Visit; onRetry: () => void }) {
  const time = new Date(visit.visitedAt).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.shop}>{visit.shopName}</Text>
          <Text style={styles.meta}>
            {visit.outcome} · {time}
          </Text>
        </View>
        <View
          style={[
            styles.badge,
            visit.syncStatus === 'synced' && styles.synced,
            visit.syncStatus === 'failed' && styles.failed,
          ]}
        >
          <Text style={styles.badgeText}>{statusLabels[visit.syncStatus]}</Text>
        </View>
      </View>
      {!!visit.notes && <Text style={styles.notes}>{visit.notes}</Text>}
      {visit.syncStatus === 'failed' && (
        <View>
          <Text style={styles.syncError}>{visit.lastSyncError}</Text>
          <Pressable onPress={onRetry}>
            <Text style={styles.action}>Retry sync</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#f4f6f3',
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#64756d',
  },
  title: { fontSize: 27, fontWeight: '700', color: '#15231e' },
  addButton: {
    backgroundColor: '#126b57',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  addText: { color: 'white', fontWeight: '700' },
  list: { paddingBottom: 24 },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  muted: { color: '#728078', fontSize: 15 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#24352e' },
  card: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e6ebe7',
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  shop: { fontSize: 17, fontWeight: '700', color: '#182720' },
  meta: { marginTop: 5, color: '#718078', fontSize: 13 },
  badge: {
    backgroundColor: '#fff4d8',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },
  synced: { backgroundColor: '#dff2e9' },
  failed: { backgroundColor: '#fde7e3' },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#3c5148' },
  notes: { marginTop: 12, color: '#46564e', lineHeight: 20 },
  syncError: { marginTop: 10, color: '#a83b2e', fontSize: 13 },
  action: { color: '#126b57', fontWeight: '700', marginTop: 10 },
  error: { color: '#a83b2e', textAlign: 'center' },
});
