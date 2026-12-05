import React, {useEffect, useRef, useState} from 'react';
import {Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {request, studentReportPath, tenantPath, type Row} from '../../packages/shared/api';

type Props = {base: string; token: string; tenant: string; role: string; platform: boolean};

function validId(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error('Enter a valid record ID');
  }
  return value;
}

export function MobileReleaseTools({base, token, tenant, role, platform}: Props) {
  const [target, setTarget] = useState('');
  const [recordId, setRecordId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [reason, setReason] = useState('');
  const [minutes, setMinutes] = useState('15');
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  const admin = role === 'ADMIN' && !platform;
  const canPay = !platform && ['ADMIN', 'PARENT', 'STUDENT'].includes(role);
  const canReport = canPay;

  useEffect(() => () => active.current?.abort(), []);

  const path = (resource: string) => platform
    ? `/platform/tenants/${validId(target)}/${resource}`
    : tenantPath(validId(tenant), resource);

  const run = async (label: string, operation: (signal: AbortSignal) => Promise<unknown>) => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const value = await operation(controller.signal);
      if (!controller.signal.aborted) setResult({operation: label, value});
    } catch (reason) {
      if (!controller.signal.aborted) setError(String(reason));
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  const call = (label: string, resource: string, method = 'GET', body?: Row) =>
    run(label, signal => request<unknown>(base, token, path(resource), method, body, signal));

  const confirm = (title: string, description: string, action: () => void) => Alert.alert(title, description, [
    {text: 'Cancel', style: 'cancel'},
    {text: 'Continue', style: 'destructive', onPress: () => safely(action)},
  ]);

  const safely = (action: () => void) => {
    setError('');
    try {
      action();
    } catch (reason) {
      setError(String(reason));
    }
  };

  const button = (label: string, action: () => void, destructive = false) => <Pressable
    key={label}
    accessibilityRole="button"
    accessibilityState={{disabled: busy}}
    disabled={busy}
    onPress={() => safely(action)}
    style={[styles.button, destructive && styles.destructive, busy && styles.disabled]}
  >
    <Text style={styles.buttonText}>{label}</Text>
  </Pressable>;

  const field = (label: string, value: string, onChangeText: (value: string) => void, placeholder = '') => <View key={label} style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} editable={!busy} style={styles.input}/>
  </View>;

  const requestClosure = () => {
    if (!reason.trim()) {
      setError('Enter a reason before requesting tenant closure.');
      return;
    }
    void call('Request tenant closure', 'closure-requests', 'POST', {reason: reason.trim()});
  };

  const createHold = () => {
    if (!reason.trim()) {
      setError('Enter a reason before creating a retention hold.');
      return;
    }
    confirm('Create retention hold?', 'This places a tenant-wide preservation hold. It does not delete records.', () => {
      void call('Create retention hold', 'retention-holds', 'POST', {reason: reason.trim()});
    });
  };

  const report = () => {
    if (!academicYear.trim() || academicYear.trim().length > 30) {
      setError('Enter an academic year label of at most 30 characters.');
      return;
    }
    void run('Student report card', signal => request<unknown>(
      base, token, studentReportPath(validId(tenant), validId(studentId), academicYear, 'json'), 'GET', undefined, signal,
    ));
  };

  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>Release controls</Text>
    <Text style={styles.note}>Sensitive operations are permission-checked by the server. Record IDs must be valid UUIDs.</Text>
    {platform ? field('Tenant ID', target, setTarget, 'Tenant UUID') : null}
    {field('Record ID', recordId, setRecordId, 'Grant, hold, closure, invoice, or academic-year UUID')}
    {admin || platform ? field('Reason', reason, setReason, 'Reason for this operation') : null}

    {platform ? <View style={styles.section}>
      <Text style={styles.sectionTitle}>Platform operator</Text>
      {button('Request support', () => {
        if (!reason.trim()) {
          setError('Enter a reason before requesting support.');
          return;
        }
        void call('Request support', 'support-grants', 'POST', {reason: reason.trim()});
      })}
      {button('Read approved diagnostics', () => void call('Read approved diagnostics', `support-grants/${validId(recordId)}/diagnostics`))}
      {button('Approve tenant suspension', () => confirm('Approve tenant suspension?', 'This will suspend the selected tenant.', () => {
        void call('Approve tenant suspension', `closure-requests/${validId(recordId)}/approve`, 'POST', {});
      }), true)}
    </View> : null}

    {admin ? <View style={styles.section}>
      <Text style={styles.sectionTitle}>Support and governance</Text>
      {field('Support duration in minutes (5–60)', minutes, setMinutes)}
      {button('List support grants', () => void call('List support grants', 'support-grants'))}
      {button('Approve grant', () => {
        const duration = Number(minutes);
        if (!Number.isInteger(duration) || duration < 5 || duration > 60) {
          setError('Support duration must be a whole number from 5 to 60 minutes.');
          return;
        }
        void call('Approve grant', `support-grants/${validId(recordId)}/approve`, 'POST', {minutes: duration});
      })}
      {button('Revoke grant', () => void call('Revoke grant', `support-grants/${validId(recordId)}/revoke`, 'POST', {}), true)}
      {button('Close ended academic year', () => confirm('Close academic year?', 'Supported records in this year will be locked.', () => {
        void call('Close academic year', `academic-years/${validId(recordId)}/close`, 'POST', {});
      }), true)}
      {button('List closure requests', () => void call('List closure requests', 'closure-requests'))}
      {button('Request tenant closure', requestClosure, true)}
      {button('List retention holds', () => void call('List retention holds', 'retention-holds'))}
      {button('Create retention hold', createHold, true)}
      {button('Release retention hold', () => confirm('Release retention hold?', 'Confirm with your privacy lead before releasing this hold.', () => {
        void call('Release retention hold', `retention-holds/${validId(recordId)}/release`, 'POST', {reason: reason.trim()});
      }), true)}
      {button('Export summary counts', () => void call('Export summary counts', 'export-summary'))}
      {button('List student documents', () => void call('List student documents', 'documents'))}
      {button('Subscription receipts', () => void call('Subscription receipts', 'subscription/receipts'))}
      {button('Checkout status', () => void call('Checkout status', 'hosted-checkouts'))}
      {button('Start subscription checkout (plan ID)', () => void call('Start subscription checkout', `subscription/checkout`, 'POST', {planId: validId(recordId)}))}
    </View> : null}

    {canPay ? <View style={styles.section}>
      <Text style={styles.sectionTitle}>Reports and payments</Text>
      {canReport ? <>
        {field('Student ID', studentId, setStudentId, 'Student UUID')}
        {field('Academic year', academicYear, setAcademicYear, 'For example, 2025-2026')}
        {button('Load accessible student report', report)}
      </> : null}
      {button('Pay school invoice (invoice ID)', () => void call('Pay school invoice', `student-invoices/${validId(recordId)}/checkout`, 'POST', {}))}
    </View> : null}

    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {busy ? <Text accessibilityRole="progressbar" style={styles.note}>Working…</Text> : null}
    {result !== null ? <ScrollView style={styles.result} nestedScrollEnabled>
      <Text selectable style={styles.resultText}>{JSON.stringify(result, null, 2)}</Text>
    </ScrollView> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: {backgroundColor: 'white', borderColor: '#dde4ee', borderRadius: 14, borderWidth: 1, marginVertical: 8, padding: 16},
  heading: {color: '#18253a', fontSize: 18, fontWeight: '700', marginBottom: 8},
  note: {color: '#52647a', fontSize: 13, marginBottom: 8},
  section: {borderTopColor: '#e5eaf0', borderTopWidth: 1, marginTop: 12, paddingTop: 12},
  sectionTitle: {color: '#263850', fontSize: 15, fontWeight: '700', marginBottom: 6},
  field: {marginVertical: 5},
  label: {color: '#52647a', fontSize: 12, fontWeight: '600', marginBottom: 4},
  input: {backgroundColor: 'white', borderColor: '#aab8ca', borderRadius: 8, borderWidth: 1, color: '#18253a', minHeight: 42, paddingHorizontal: 10},
  button: {alignItems: 'center', backgroundColor: '#3155a6', borderRadius: 8, justifyContent: 'center', marginVertical: 4, minHeight: 42, padding: 10},
  buttonText: {color: 'white', fontWeight: '600'},
  destructive: {backgroundColor: '#8b2f26'},
  disabled: {opacity: 0.5},
  error: {backgroundColor: '#ffe9e7', borderRadius: 8, color: '#812519', marginTop: 8, padding: 10},
  result: {backgroundColor: '#f4f6fa', borderRadius: 8, marginTop: 8, maxHeight: 260, padding: 10},
  resultText: {color: '#18253a', fontFamily: 'monospace', fontSize: 12},
});
