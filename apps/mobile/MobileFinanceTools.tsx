import React, {useEffect, useRef, useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {request, rupees, tenantPath, tenantQueryPath, toMinor, type Row} from '../../packages/shared/api';

type Props = {page: 'fee-billing' | 'accounting'; base: string; token: string; tenant: string};
type Preview = {digest: string; studentCount: number; amountMinor: number; totalMinor: number; students: Row[]};
type Ledger = {schools: Row[]; accounts: Row[]; journals: Row[]; trialBalance: Row[]; closures: Row[]; hasMore: boolean};
type Choice = {value: string; label: string};

const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
const text = (value: unknown) => value == null ? '—' : String(value);
const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
const validMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

function Money({value}: {value: unknown}) {
  try {
    const amount = BigInt(String(value ?? 0));
    const absolute = amount < 0n ? -amount : amount;
    return <Text>{`${amount < 0n ? '-' : ''}₹${(absolute / 100n).toLocaleString('en-IN')}.${String(absolute % 100n).padStart(2, '0')}`}</Text>;
  } catch {
    return <Text>—</Text>;
  }
}

function Action({label, onPress, disabled = false, secondary = false}: {label: string; onPress: () => void; disabled?: boolean; secondary?: boolean}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondaryButton, disabled && styles.disabled]}>
    <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
  </Pressable>;
}

function Field({label, value, onChange, disabled, placeholder, keyboardType, multiline = false, maxLength}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'numeric';
  multiline?: boolean;
  maxLength?: number;
}) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} editable={!disabled} value={value} onChangeText={onChange} placeholder={placeholder}
      keyboardType={keyboardType} multiline={multiline} maxLength={maxLength}
      style={[styles.input, multiline && styles.multiline, disabled && styles.disabled]}/>
  </View>;
}

function Check({label, checked, onChange, disabled}: {label: string; checked: boolean; onChange: (checked: boolean) => void; disabled: boolean}) {
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked, disabled}}
    disabled={disabled} onPress={() => onChange(!checked)} style={styles.checkRow}>
    <View style={[styles.checkbox, checked && styles.checkboxChecked]}><Text style={styles.checkmark}>{checked ? '✓' : ''}</Text></View>
    <Text style={styles.checkLabel}>{label}</Text>
  </Pressable>;
}

function ChoiceField({label, value, options, onChange, disabled}: {
  label: string;
  value: string;
  options: Choice[];
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${options.find(option => option.value === value)?.label ?? 'Choose'}`}
      accessibilityState={{disabled}} disabled={disabled} onPress={() => setOpen(true)} style={styles.select}>
      <Text style={styles.selectText}>{options.find(option => option.value === value)?.label ?? `Choose ${label.toLowerCase()}`}</Text>
      <Text style={styles.selectArrow}>⌄</Text>
    </Pressable>
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
      <View style={styles.modalBackdrop}><View style={styles.modal}>
        <Text accessibilityRole="header" style={styles.heading}>{label}</Text>
        <ScrollView>
          {options.map(option => <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{checked: option.value === value}}
            onPress={() => {onChange(option.value); setOpen(false)}} style={styles.choice}>
            <Text style={styles.bodyText}>{option.value === value ? '● ' : '○ '}{option.label}</Text>
          </Pressable>)}
          {!options.length ? <Text style={styles.note}>No options available.</Text> : null}
        </ScrollView>
        <Action label="Cancel" secondary onPress={() => setOpen(false)}/>
      </View></View>
    </Modal>
  </>;
}

function Notice({error, message}: {error: string; message: string}) {
  return <>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {message ? <Text accessibilityRole="text" style={styles.success}>{message}</Text> : null}
  </>;
}

function FeeBilling({base, token, tenant}: Omit<Props, 'page'>) {
  const [structures, setStructures] = useState<Row[]>([]);
  const [classes, setClasses] = useState<Row[]>([]);
  const [history, setHistory] = useState<Row[]>([]);
  const [fee, setFee] = useState('');
  const [period, setPeriod] = useState('');
  const [due, setDue] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refresh, setRefresh] = useState(0);
  const active = useRef<AbortController | null>(null);

  const path = (resource: string) => tenantPath(tenant, resource);
  useEffect(() => {
    const controller = new AbortController();
    setLoaded(false);
    setError('');
    Promise.all([
      request<Row[]>(base, token, path('fee-structures'), 'GET', undefined, controller.signal),
      request<Row[]>(base, token, path('classes'), 'GET', undefined, controller.signal),
      request<Row[]>(base, token, path('fee-billing'), 'GET', undefined, controller.signal),
    ]).then(([feeRows, classRows, batches]) => {
      if (!controller.signal.aborted) {
        setStructures(feeRows); setClasses(classRows); setHistory(batches); setLoaded(true);
      }
    }).catch(reason => {
      if (!controller.signal.aborted) setError(String(reason));
    });
    return () => {controller.abort(); active.current?.abort()};
  }, [base, token, tenant, refresh]);

  function change(setter: (value: string) => void, value: string) {
    setter(value); setPreview(null); setConfirmed(false); setMessage(''); setError('');
  }

  async function run(commit: boolean) {
    if (active.current || busy || !fee || !period || !due || (commit && (!preview || !confirmed))) return;
    const controller = new AbortController();
    active.current = controller; setBusy(true); setError(''); setMessage('');
    try {
      const body = {feeStructureId: fee, periodStart: `${period}-01`, dueDate: due};
      if (commit) {
        const result = await request<{id: string; studentCount: number; replayed: boolean}>(base, token, path('fee-billing/commit'), 'POST',
          {...body, digest: preview!.digest, confirmed: 'true'}, controller.signal);
        if (!controller.signal.aborted) {
          setMessage(`${result.replayed ? 'Existing batch recovered: ' : 'Batch committed: '}${result.studentCount} invoices.`);
          setPreview(null); setConfirmed(false); setRefresh(value => value + 1);
        }
      } else {
        const result = await request<Preview>(base, token, path('fee-billing/preview'), 'POST', body, controller.signal);
        if (!controller.signal.aborted) {setPreview(result); setConfirmed(false)}
      }
    } catch (reason) {
      if (!controller.signal.aborted) setError(`${String(reason)} — Check billing history before retrying.`);
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const feeOptions = structures.map(row => ({
    value: String(row.id),
    label: `${text(row.name)} · ${text(classes.find(item => item.id === row.class_id)?.name ?? row.class_id)} · ${rupees(Number(row.amount))}`,
  }));
  return <View style={styles.card}>
    <View style={styles.header}>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>Finance</Text><Text accessibilityRole="header" style={styles.title}>Monthly fee billing</Text></View>
      <Action label="Refresh" secondary disabled={busy} onPress={() => setRefresh(value => value + 1)}/>
    </View>
    <Text style={styles.note}>Preview invoices for the current active roster. Existing payment records are unchanged.</Text>
    <Notice error={error} message={message}/>
    {!loaded && !error ? <Text style={styles.note}>Loading fee structures and billing history…</Text> : null}
    <ChoiceField label="Fee structure" value={fee} options={feeOptions} disabled={busy || !loaded} onChange={value => change(setFee, value)}/>
    <Field label="Billing month" value={period} disabled={busy} placeholder="YYYY-MM" onChange={value => change(setPeriod, value)}/>
    <Field label="Due date" value={due} disabled={busy} placeholder="YYYY-MM-DD" onChange={value => change(setDue, value)}/>
    <Action label={busy ? 'Working…' : 'Preview invoices'} disabled={busy || !loaded || !fee || !validMonth(period) || !validDate(due)} onPress={() => void run(false)}/>
    {preview ? <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>Review the batch</Text>
      <Text style={styles.bodyText}>Preview digest: {preview.digest}</Text>
      <Text style={styles.bodyText}>Students: {preview.studentCount}</Text>
      <Text style={styles.bodyText}>Per student: {rupees(preview.amountMinor)}</Text>
      <Text style={styles.bodyText}>Total: {rupees(preview.totalMinor)}</Text>
      <Text style={styles.subheading}>Current roster</Text>
      {preview.students.map((student, index) => <View key={String(student.id ?? index)} style={styles.listRow}>
        <Text style={styles.bodyText}>{text(student.name)}</Text><Text style={styles.note}>Admission no.: {text(student.admission_no)}</Text>
      </View>)}
      <Text style={styles.note}>This uses the current active roster, not historical enrollment. It does not detect manually issued equivalent fees, apply concessions, or charge a payment method. One batch per fee structure and month.</Text>
      <Check label="I reviewed the roster and confirmed there are no duplicate manual charges." checked={confirmed} disabled={busy} onChange={setConfirmed}/>
      <Action label="Generate invoices" disabled={busy || !confirmed} onPress={() => void run(true)}/>
    </View> : null}
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>Billing history</Text>
      {history.length ? history.map((row, index) => <View key={String(row.id ?? index)} style={styles.listRow}>
        <Text style={styles.bodyText}>{text(row.fee_name)} · {text(row.class_name)}</Text>
        <Text style={styles.note}>{text(row.period_start)} · Due {text(row.due_date)} · {text(row.student_count)} students</Text>
        <Text style={styles.bodyText}><Money value={Number(row.amount_minor) * Number(row.student_count)}/></Text>
      </View>) : <Text style={styles.note}>No committed batches.</Text>}
    </View>
  </View>;
}

function LedgerScreen({base, token, tenant}: Omit<Props, 'page'>) {
  const [school, setSchool] = useState('');
  const [asOf, setAsOf] = useState(today);
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<Ledger>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [kind, setKind] = useState('ASSET');
  const [debit, setDebit] = useState('');
  const [credit, setCredit] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [reference, setReference] = useState('');
  const [memo, setMemo] = useState('');
  const [postConfirmed, setPostConfirmed] = useState(false);
  const [reverseId, setReverseId] = useState('');
  const [reverseDate, setReverseDate] = useState(today);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseConfirmed, setReverseConfirmed] = useState(false);
  const [through, setThrough] = useState('');
  const [reason, setReason] = useState('');
  const [closeConfirmed, setCloseConfirmed] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const keys = useRef<Record<string, string>>({});
  const path = (suffix = '') => tenantPath(tenant, `accounting${suffix}`);

  async function load(signal: AbortSignal) {
    const query: Record<string, string> = {offset: String(offset), asOf};
    if (school) query.schoolId = school;
    const result = await request<Ledger>(base, token, tenantQueryPath(tenant, 'accounting', query), 'GET', undefined, signal);
    if (!signal.aborted) setData(result);
  }

  useEffect(() => {
    const controller = new AbortController();
    setData(undefined); setError('');
    load(controller.signal).catch(reason => {if (!controller.signal.aborted) setError(String(reason))});
    return () => {controller.abort(); pending.current?.abort()};
  }, [base, token, tenant, school, asOf, offset]);

  function reset(key: string) {delete keys.current[key]}
  function requestId(key: string) {return keys.current[key] ?? (keys.current[key] = Crypto.randomUUID())}

  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller; setBusy(true); setError(''); setMessage('');
    try {await action(controller.signal)}
    catch (reason) {if (!controller.signal.aborted) setError(String(reason))}
    finally {
      if (pending.current === controller) pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function save(key: string, suffix: string, body: Row, success: string, signal: AbortSignal, done: () => void) {
    await request(base, token, path(suffix), 'POST', {requestId: requestId(key), ...body}, signal);
    if (!signal.aborted) {reset(key); done(); setMessage(success); await load(signal)}
  }

  const accounts = data?.accounts ?? [];
  const journals = data?.journals ?? [];
  const accountOptions: Choice[] = accounts.map(account => ({value: String(account.id), label: `${text(account.code)} · ${text(account.name)}`}));
  const schools: Choice[] = (data?.schools ?? []).map(item => ({value: String(item.id), label: text(item.name)}));
  const journalOptions: Choice[] = journals.filter(row => !row.reversed && !row.reversal_of).map(row => ({value: String(row.id), label: `${text(row.reference)} · ₹${text(row.amount_minor)} paise`}));
  const balance = data?.trialBalance ?? [];
  let totalDebit = 0n, totalCredit = 0n;
  for (const row of balance) {
    try {totalDebit += BigInt(String(row.debit_minor ?? 0)); totalCredit += BigInt(String(row.credit_minor ?? 0))} catch {}
  }

  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.title}>School accounting ledger</Text>
    <Text style={styles.note}>Manual double-entry accounting. This ledger does not automatically post fee payments or transfer money. Review existing financial records before posting.</Text>
    <Notice error={error} message={message}/>
    <ChoiceField label="Accounting school" value={school} options={schools} disabled={busy} onChange={value => {
      setSchool(value); setOffset(0); keys.current = {}; setDebit(''); setCredit(''); setReverseId('');
      setPostConfirmed(false); setReverseConfirmed(false); setCloseConfirmed(false);
    }}/>
    <Field label="Balance as of" value={asOf} disabled={busy} placeholder="YYYY-MM-DD" onChange={value => {setAsOf(value); setOffset(0)}}/>
    {!validDate(asOf) || asOf > today() ? <Text style={styles.error}>Enter a valid balance date no later than today (YYYY-MM-DD).</Text> : null}
    <Action label="Refresh ledger" secondary disabled={busy} onPress={() => void run(load)}/>
    {school && data ? <>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Chart of accounts</Text>
        <Field label="Account code" value={code} disabled={busy} maxLength={30} onChange={value => {reset('account'); setCode(value)}}/>
        <Field label="Account name" value={name} disabled={busy} maxLength={150} onChange={value => {reset('account'); setName(value)}}/>
        <ChoiceField label="Account type" value={kind} options={['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'].map(value => ({value, label: value}))}
          disabled={busy} onChange={value => {reset('account'); setKind(value)}}/>
        <Action label="Create account" disabled={busy || !code.trim() || !name.trim()} onPress={() => void run(signal =>
          save('account', '/accounts', {schoolId: school, code, name, kind}, 'Account created.', signal, () => {setCode(''); setName('')}))}/>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Post journal</Text>
        <Field label="Posting date" value={date} disabled={busy} placeholder="YYYY-MM-DD" onChange={value => {reset('journal'); setPostConfirmed(false); setDate(value)}}/>
        <ChoiceField label="Debit account" value={debit} options={accountOptions} disabled={busy} onChange={value => {reset('journal'); setPostConfirmed(false); setDebit(value)}}/>
        <ChoiceField label="Credit account" value={credit} options={accountOptions} disabled={busy} onChange={value => {reset('journal'); setPostConfirmed(false); setCredit(value)}}/>
        <Field label="Amount (₹)" value={amount} disabled={busy} keyboardType="decimal-pad" onChange={value => {reset('journal'); setPostConfirmed(false); setAmount(value)}}/>
        <Field label="Journal reference" value={reference} disabled={busy} maxLength={80} onChange={value => {reset('journal'); setPostConfirmed(false); setReference(value)}}/>
        <Field label="Journal memo" value={memo} disabled={busy} maxLength={500} multiline onChange={value => {reset('journal'); setPostConfirmed(false); setMemo(value)}}/>
        <Text style={styles.note}>A balanced journal debits and credits the same amount. Choose two different accounts and review for duplicate entries.</Text>
        <Check label="I reviewed both accounts and confirmed this is not a duplicate entry." checked={postConfirmed} disabled={busy} onChange={value => {reset('journal'); setPostConfirmed(value)}}/>
        <Action label="Post balanced journal" disabled={busy || !postConfirmed || !debit || !credit || debit === credit || !amount || !validDate(date) || date > today() || !reference.trim() || !memo.trim()}
          onPress={() => void run(signal => save('journal', '/journals', {
            schoolId: school, postedOn: date, debitAccount: debit, creditAccount: credit,
            amountMinor: Number(toMinor(amount)), reference, memo, confirmed: postConfirmed,
          }, 'Balanced journal posted.', signal, () => {setReference(''); setMemo(''); setAmount(''); setPostConfirmed(false)}))}/>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Trial balance</Text>
        {balance.map((row, index) => <View key={String(row.id ?? index)} style={styles.listRow}>
          <Text style={styles.bodyText}>{text(row.code)} · {text(row.name)}</Text>
          <Text style={styles.note}>Debit <Money value={row.debit_minor}/> · Credit <Money value={row.credit_minor}/></Text>
          <Text style={styles.note}>Net (Dr − Cr): <Money value={row.net_minor}/></Text>
        </View>)}
        <Text style={styles.bodyText}>Total debit <Money value={totalDebit}/> · Total credit <Money value={totalCredit}/></Text>
        <Text style={styles.bodyText}>Difference <Money value={totalDebit - totalCredit}/></Text>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Journal history</Text>
        {journals.map((row, index) => <View key={String(row.id ?? index)} style={styles.listRow}>
          <Text style={styles.bodyText}>{text(row.posted_on)} · {text(row.reference)}{row.reversed ? ' (Reversed)' : row.reversal_of ? ' (Reversal)' : ''}</Text>
          <Text style={styles.note}>Debit {text(row.debit_code)} · Credit {text(row.credit_code)}</Text>
          <Text style={styles.note}><Money value={row.amount_minor}/> · {text(row.memo)}</Text>
        </View>)}
        <View style={styles.pagination}>
          <Action label="Previous" secondary disabled={busy || offset === 0} onPress={() => {setReverseId(''); setOffset(value => Math.max(0, value - 50))}}/>
          <Text style={styles.note}>Page {offset / 50 + 1}</Text>
          <Action label="Next" secondary disabled={busy || !data.hasMore} onPress={() => {setReverseId(''); setOffset(value => value + 50)}}/>
        </View>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Reverse journal</Text>
        <ChoiceField label="Original unreversed journal" value={reverseId} options={journalOptions} disabled={busy} onChange={value => {reset('reverse'); setReverseConfirmed(false); setReverseId(value)}}/>
        <Field label="Reversal date" value={reverseDate} disabled={busy} placeholder="YYYY-MM-DD" onChange={value => {reset('reverse'); setReverseConfirmed(false); setReverseDate(value)}}/>
        <Field label="Reversal reason" value={reverseReason} disabled={busy} maxLength={500} onChange={value => {reset('reverse'); setReverseConfirmed(false); setReverseReason(value)}}/>
        <Check label="Confirm reversing entry." checked={reverseConfirmed} disabled={busy} onChange={value => {reset('reverse'); setReverseConfirmed(value)}}/>
        <Action label="Reverse journal" disabled={busy || !reverseId || !reverseConfirmed || !reverseReason.trim() || !validDate(reverseDate) || reverseDate > today()}
          onPress={() => void run(signal => save('reverse', `/journals/${reverseId}/reverse`, {postedOn: reverseDate, reason: reverseReason, confirmed: reverseConfirmed},
            'Journal reversed.', signal, () => {setReverseId(''); setReverseReason(''); setReverseConfirmed(false)}))}/>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Close accounting period</Text>
        <Text style={styles.note}>Permanent: postings and reversals on or before this date will be rejected.</Text>
        <Field label="Close through" value={through} disabled={busy} placeholder="YYYY-MM-DD" onChange={value => {reset('close'); setCloseConfirmed(false); setThrough(value)}}/>
        <Field label="Closure reason" value={reason} disabled={busy} maxLength={500} onChange={value => {reset('close'); setCloseConfirmed(false); setReason(value)}}/>
        <Check label="I reviewed the ledger and confirm permanent closure." checked={closeConfirmed} disabled={busy} onChange={value => {reset('close'); setCloseConfirmed(value)}}/>
        <Action label="Close period permanently" disabled={busy || !validDate(through) || !reason.trim() || !closeConfirmed}
          onPress={() => void run(signal => save('close', '/close', {schoolId: school, through, reason, confirmed: closeConfirmed},
            'Accounting period closed.', signal, () => {setThrough(''); setReason(''); setCloseConfirmed(false)}))}/>
        <Text style={styles.subheading}>Closure history</Text>
        {(data.closures ?? []).map((row, index) => <Text key={String(row.id ?? index)} style={styles.note}>{text(row.closed_through)} · {text(row.reason)}</Text>)}
      </View>
    </> : null}
  </View>;
}

export function MobileFinanceTools(props: Props) {
  return props.page === 'fee-billing'
    ? <FeeBilling key={`${props.tenant}-fees`} base={props.base} token={props.token} tenant={props.tenant}/>
    : <LedgerScreen key={`${props.tenant}-ledger`} base={props.base} token={props.token} tenant={props.tenant}/>;
}

const styles = StyleSheet.create({
  card: {backgroundColor: 'white', borderRadius: 14, padding: 16, marginVertical: 8, borderWidth: 1, borderColor: '#dde4ee'},
  header: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  headerCopy: {flex: 1},
  title: {fontSize: 21, fontWeight: '700', color: '#18253a', marginBottom: 8},
  eyebrow: {fontSize: 12, color: '#52647a', fontWeight: '600'},
  heading: {fontSize: 18, fontWeight: '700', color: '#18253a', marginBottom: 8},
  subheading: {fontSize: 15, fontWeight: '600', color: '#18253a', marginTop: 12, marginBottom: 4},
  note: {fontSize: 12, color: '#52647a', lineHeight: 18, marginVertical: 4},
  bodyText: {fontSize: 14, color: '#18253a', lineHeight: 20},
  section: {borderTopWidth: 1, borderTopColor: '#e5eaf0', marginTop: 16, paddingTop: 14},
  field: {marginBottom: 10},
  label: {fontSize: 13, fontWeight: '600', color: '#35465e', marginBottom: 5},
  input: {borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, color: '#18253a', backgroundColor: 'white', minHeight: 42},
  multiline: {minHeight: 80, textAlignVertical: 'top'},
  select: {minHeight: 42, borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10},
  selectText: {color: '#18253a', flex: 1},
  selectArrow: {color: '#3155a6', fontSize: 18, paddingLeft: 8},
  choice: {paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#e5eaf0'},
  button: {backgroundColor: '#3155a6', padding: 12, borderRadius: 9, alignItems: 'center', marginVertical: 5},
  buttonText: {color: 'white', fontWeight: '700'},
  secondaryButton: {backgroundColor: 'white', borderWidth: 1, borderColor: '#cdd5e0'},
  secondaryText: {color: '#263850'},
  disabled: {opacity: 0.5},
  checkRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 9},
  checkbox: {width: 22, height: 22, borderWidth: 1, borderColor: '#718198', borderRadius: 4, alignItems: 'center', justifyContent: 'center'},
  checkboxChecked: {backgroundColor: '#3155a6', borderColor: '#3155a6'},
  checkmark: {color: 'white', fontWeight: '700'},
  checkLabel: {color: '#18253a', flex: 1, lineHeight: 20},
  listRow: {borderTopWidth: 1, borderTopColor: '#e5eaf0', paddingVertical: 9, gap: 3},
  pagination: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  error: {color: '#812519', backgroundColor: '#ffe9e7', padding: 10, borderRadius: 8, marginVertical: 8},
  success: {color: '#145c36', backgroundColor: '#e5f5ec', padding: 10, borderRadius: 8, marginVertical: 8},
  modalBackdrop: {flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end'},
  modal: {maxHeight: '80%', backgroundColor: 'white', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18},
});
