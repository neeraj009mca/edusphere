import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {display, request, tenantQueryPath, type Row} from '../../packages/shared/api';

type Filters = {actor: string; action: string; target: string; from: string; to: string};
type Result = {rows: Row[]; through: string; nextBefore: string | null; limit: number};
type Cursor = {before?: string; through?: string};

const empty: Filters = {actor: '', action: '', target: '', from: '', to: ''};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function MobileAuditTools({base, token, tenant}: {base: string; token: string; tenant: string}) {
  const [draft, setDraft] = useState<Filters>(empty);
  const [filters, setFilters] = useState<Filters>(empty);
  const [history, setHistory] = useState<Cursor[]>([{}]);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const cursor = history[history.length - 1];
  const query = useMemo(() => {
    const values: Record<string, string> = {limit: '25'};
    Object.entries(filters).forEach(([key, value]) => {if (value.trim()) values[key] = value.trim()});
    if (cursor.before) values.before = cursor.before;
    if (cursor.through) values.through = cursor.through;
    return values;
  }, [filters, cursor]);

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError('');
    request<Result>(base, token, tenantQueryPath(tenant, 'audit-search', query), 'GET', undefined, controller.signal)
      .then(value => {if (!controller.signal.aborted) setResult(value)})
      .catch(() => {if (!controller.signal.aborted) setError('Audit history could not be loaded. Check filters and administrator access, then retry.')});
    return () => controller.abort();
  }, [base, token, tenant, query, revision]);

  function applyFilters() {
    if (draft.target.trim() && !uuid.test(draft.target.trim())) {
      setError('Target record ID must be a valid UUID.');
      return;
    }
    if (draft.from && draft.to && draft.from > draft.to) {
      setError('From date must be on or before the through date.');
      return;
    }
    setFilters({...draft});
    setHistory([{}]);
    setResult(null);
    setError('');
  }

  function setFilter(field: keyof Filters, value: string) {
    setDraft(current => ({...current, [field]: value}));
  }

  function input(label: string, field: keyof Filters, placeholder?: string, maxLength = 255, keyboardType: 'default' | 'numeric' = 'default') {
    return <View style={styles.field} key={field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        maxLength={maxLength}
        keyboardType={keyboardType}
        placeholder={placeholder}
        value={draft[field]}
        onChangeText={value => setFilter(field, value)}
        style={styles.input}
      />
    </View>;
  }

  return <View style={styles.card}>
    <Text style={styles.title}>Audit explorer</Text>
    <Text style={styles.note}>Search the full audit history. Dates use UTC. Pages keep the same event boundary; refresh to see newer events.</Text>
    {input('Actor (exact)', 'actor')}
    {input('Action (exact)', 'action', 'e.g. MEMBERSHIP_CHANGE', 100)}
    {input('Target record ID', 'target', 'UUID', 36)}
    {input('From date (UTC)', 'from', 'YYYY-MM-DD', 10)}
    {input('Through date (UTC)', 'to', 'YYYY-MM-DD', 10)}
    <Pressable accessibilityRole="button" onPress={applyFilters} style={styles.button}><Text style={styles.buttonText}>Search audit history</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={() => {setDraft(empty); setFilters(empty); setHistory([{}]); setRevision(value => value + 1)}} style={styles.secondary}>
      <Text style={styles.secondaryText}>Clear filters</Text>
    </Pressable>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!result && !error ? <Text style={styles.note}>Loading audit events…</Text> : null}
    {result && result.rows.length === 0 ? <Text style={styles.note}>No audit events match these filters.</Text> : null}
    {result?.rows.map(row => <View key={String(row.id)} style={styles.record}>
      {['id', 'created_at', 'actor', 'action', 'target_id'].map(field => <View key={field} style={styles.recordField}>
        <Text style={styles.label}>{field.replace(/_/g, ' ')}</Text>
        <Text selectable style={styles.value}>{display(field, row[field])}</Text>
      </View>)}
    </View>)}
    <View style={styles.pagination}>
      <Pressable disabled={!result || history.length === 1} onPress={() => {setResult(null); setHistory(current => current.slice(0, -1))}} style={[styles.pageButton, (!result || history.length === 1) && styles.disabled]}>
        <Text style={styles.secondaryText}>Previous</Text>
      </Pressable>
      <Text style={styles.note}>Page {history.length}</Text>
      <Pressable disabled={!result?.nextBefore} onPress={() => {
        if (result?.nextBefore) {
          setHistory(current => [...current.map(item => ({...item, through: result.through})), {before: result.nextBefore!, through: result.through}]);
          setResult(null);
        }
      }} style={[styles.pageButton, !result?.nextBefore && styles.disabled]}>
        <Text style={styles.secondaryText}>Next</Text>
      </Pressable>
      <Pressable onPress={() => setRevision(value => value + 1)} style={styles.pageButton}><Text style={styles.secondaryText}>Retry</Text></Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  card: {backgroundColor: 'white', borderRadius: 14, padding: 16, marginVertical: 8, borderWidth: 1, borderColor: '#dde4ee'},
  title: {fontSize: 19, fontWeight: '700' as const, color: '#18253a', marginBottom: 8},
  note: {fontSize: 12, color: '#52647a', marginVertical: 6},
  field: {marginVertical: 5},
  label: {fontSize: 12, fontWeight: '600' as const, color: '#52647a', marginBottom: 4, textTransform: 'capitalize' as const},
  input: {borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, color: '#18253a', minHeight: 42},
  button: {backgroundColor: '#3155a6', padding: 12, borderRadius: 9, alignItems: 'center' as const, marginVertical: 4},
  buttonText: {color: 'white', fontWeight: '600' as const},
  secondary: {padding: 10, alignItems: 'center' as const},
  secondaryText: {color: '#3155a6', fontWeight: '600' as const},
  error: {color: '#812519', backgroundColor: '#ffe9e7', padding: 10, borderRadius: 8, marginTop: 8},
  record: {borderTopWidth: 1, borderTopColor: '#e5eaf0', paddingVertical: 10},
  recordField: {paddingVertical: 2},
  value: {color: '#18253a', fontSize: 13, marginTop: 2},
  pagination: {flexDirection: 'row' as const, justifyContent: 'space-between', alignItems: 'center' as const, flexWrap: 'wrap' as const, marginTop: 10},
  pageButton: {padding: 9, borderWidth: 1, borderColor: '#cdd5e0', borderRadius: 8},
  disabled: {opacity: 0.4},
});
