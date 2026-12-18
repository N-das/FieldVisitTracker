import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { VisitOutcome } from '../types/visit';
import { useTodayVisits } from '../hooks/useTodayVisits';

type Props = NativeStackScreenProps<RootStackParamList, 'AddVisit'>;
const outcomes: VisitOutcome[] = ['Interested', 'Not Interested', 'Follow Up'];

export default function AddVisitScreen({ navigation }: Props) {
  const { createVisit } = useTodayVisits();
  const [shopName, setShopName] = useState('');
  const [notes, setNotes] = useState('');
  const [outcome, setOutcome] = useState<VisitOutcome>('Interested');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit() {
    if (!shopName.trim()) {
      setError('Enter a shop name to save this visit.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createVisit({ shopName, outcome, notes });
      navigation.goBack();
    } catch (e) {
      setError(
        e instanceof Error
          ? `Could not save visit: ${e.message}`
          : 'Could not save visit. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>Log a visit</Text>
        <Text style={styles.help}>
          Your visit is saved on this device first.
        </Text>
        <Text style={styles.label}>SHOP NAME</Text>
        <TextInput
          value={shopName}
          onChangeText={setShopName}
          placeholder="e.g. Green Street Market"
          placeholderTextColor="#89958e"
          style={styles.input}
          autoCapitalize="words"
          returnKeyType="next"
        />
        <Text style={styles.label}>OUTCOME</Text>
        <View style={styles.choices}>
          {outcomes.map(value => (
            <Pressable
              key={value}
              onPress={() => setOutcome(value)}
              style={[styles.choice, outcome === value && styles.selected]}
            >
              <Text
                style={[
                  styles.choiceText,
                  outcome === value && styles.selectedText,
                ]}
              >
                {value}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>NOTES</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Add details from your conversation…"
          placeholderTextColor="#89958e"
          style={[styles.input, styles.notes]}
          multiline
          textAlignVertical="top"
        />
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={submit}
          style={[styles.save, saving && styles.disabled]}
        >
          {saving ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Save visit</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f6f3' },
  content: { padding: 20, paddingBottom: 40 },
  heading: { fontSize: 27, fontWeight: '700', color: '#15231e' },
  help: { fontSize: 14, color: '#718078', marginTop: 6, marginBottom: 28 },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#53645b',
    marginBottom: 9,
    marginTop: 18,
  },
  input: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#dce4de',
    borderRadius: 12,
    padding: 14,
    color: '#182720',
    fontSize: 16,
  },
  choices: { gap: 8 },
  choice: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#dce4de',
    borderRadius: 11,
    padding: 13,
  },
  selected: { borderColor: '#126b57', backgroundColor: '#e9f4ef' },
  choiceText: { color: '#45564d', fontWeight: '600' },
  selectedText: { color: '#126b57' },
  notes: { minHeight: 125 },
  save: {
    marginTop: 28,
    backgroundColor: '#126b57',
    borderRadius: 12,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.65 },
  saveText: { color: 'white', fontSize: 16, fontWeight: '700' },
  error: { color: '#a83b2e', marginTop: 14 },
});
