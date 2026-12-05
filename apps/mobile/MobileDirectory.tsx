import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {display, request, tenantQueryPath, type Row} from '../../packages/shared/api';

type Result = {rows: Row[]; nextOffset: number | null; limit: number; offset: number};

export function MobileDirectory({base, token, tenant, resource, revision}: {
  base: string;
  token: string;
  tenant: string;
  resource: 'students' | 'staff';
  revision: number;
}) {
  const [query, setQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const limit = 25;

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError('');
    request<Result>(base, token, tenantQueryPath(tenant, `directory/${resource}`, {q: query, limit: String(limit), offset: String(offset)}), 'GET', undefined, controller.signal)
      .then(result => {if (!controller.signal.aborted) setData(result)})
      .catch(() => {if (!controller.signal.aborted) setError('Directory unavailable. Check your access and retry.')});
    return () => controller.abort();
  }, [base, token, tenant, resource, query, offset, revision, refresh]);

  const columns = resource === 'students'
    ? ['id', 'school_id', 'class_id', 'admission_no', 'name', 'active']
    : ['id', 'school_id', 'name', 'employee_no'];

  return <View style={styles.card}>
    <View style={styles.header}>
      <Text style={styles.title}>{resource === 'students' ? 'Student directory' : 'Staff directory'}</Text>
      <Pressable accessibilityRole="button" onPress={() => setRefresh(value => value + 1)} style={styles.refresh}>
        <Text style={styles.refreshText}>Refresh</Text>
      </Pressable>
    </View>
    <TextInput
      accessibilityLabel={`Search ${resource}`}
      maxLength={100}
      placeholder="Search name or record number"
      value={query}
      onChangeText={value => {setQuery(value); setOffset(0)}}
      style={styles.input}
    />
    <Text style={styles.note}>Server-side search · up to 25 records per page</Text>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!data && !error ? <Text style={styles.note}>Loading records…</Text> : null}
    {data?.rows.length === 0 ? <Text style={styles.note}>No matching records.</Text> : null}
    {data?.rows.map(row => <View key={String(row.id)} style={styles.record}>
      {columns.map(field => <View key={field} style={styles.field}>
        <Text style={styles.label}>{field.replace(/_/g, ' ')}</Text>
        <Text selectable style={styles.value}>{display(field, row[field])}</Text>
      </View>)}
    </View>)}
    <View style={styles.pagination}>
      <Pressable
        accessibilityRole="button"
        disabled={!data || offset === 0}
        onPress={() => setOffset(value => Math.max(0, value - limit))}
        style={[styles.pageButton, (!data || offset === 0) && styles.disabled]}
      ><Text style={styles.refreshText}>Previous</Text></Pressable>
      <Text style={styles.note}>Page {Math.floor(offset / limit) + 1}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={!data || data.nextOffset === null}
        onPress={() => {if (data?.nextOffset != null) setOffset(data.nextOffset)}}
        style={[styles.pageButton, (!data || data.nextOffset === null) && styles.disabled]}
      ><Text style={styles.refreshText}>Next</Text></Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  card: {backgroundColor: 'white', borderRadius: 14, padding: 16, marginVertical: 8, borderWidth: 1, borderColor: '#dde4ee'},
  header: {flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between', gap: 8},
  title: {fontSize: 18, fontWeight: '700' as const, color: '#18253a', flex: 1},
  refresh: {paddingVertical: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: '#cdd5e0', borderRadius: 8},
  refreshText: {color: '#3155a6', fontWeight: '600' as const},
  input: {borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, color: '#18253a', minHeight: 42, marginTop: 10},
  note: {fontSize: 12, color: '#52647a', marginVertical: 6},
  error: {color: '#812519', backgroundColor: '#ffe9e7', padding: 10, borderRadius: 8, marginTop: 8},
  record: {borderTopWidth: 1, borderTopColor: '#e5eaf0', paddingVertical: 9},
  field: {paddingVertical: 2},
  label: {fontSize: 11, fontWeight: '600' as const, color: '#52647a', textTransform: 'capitalize' as const},
  value: {fontSize: 14, color: '#18253a', marginTop: 2},
  pagination: {flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between', marginTop: 10},
  pageButton: {padding: 9, borderWidth: 1, borderColor: '#cdd5e0', borderRadius: 8},
  disabled: {opacity: 0.4},
});
