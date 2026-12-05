import React, {useEffect, useRef, useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {request, tenantPath, tenantQueryPath, type Row} from '../../packages/shared/api';

export type MobileAcademicToolsProps = {
  page: 'student-lifecycle' | 'student-credentials' | 'question-bank' | 'question-papers';
  base: string;
  token: string;
  tenant: string;
  admin: boolean;
};

type Choice = {value: string; label: string};
type Report = {title: string; lines: string[]};
type LifecycleData = {classes: Row[]; runs: Row[]; documents: Row[]};
type LifecyclePreview = {digest: string; studentCount: number; students: Row[]};
type CredentialData = {credentials: Row[]; students: Row[]};
type BankData = {rows: Row[]; classes: Row[]; subjects: Row[]; hasMore: boolean};
type PaperData = {classes: Row[]; subjects: Row[]; questions: Row[]; papers: Row[]; hasMore: boolean};

const blankQuestion = {
  classId: '',
  subjectId: '',
  kind: 'DESCRIPTIVE',
  difficulty: 'MEDIUM',
  topic: '',
  prompt: '',
  answer: '',
  marks: '1',
};

function text(row: Row, key: string): string {
  return String(row[key] ?? '');
}

function ActionButton({label, onPress, disabled = false, secondary = false}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return <Pressable
    accessibilityRole="button"
    accessibilityState={{disabled}}
    disabled={disabled}
    onPress={onPress}
    style={[styles.button, secondary && styles.secondaryButton, disabled && styles.disabled]}
  >
    <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{label}</Text>
  </Pressable>;
}

function ChoiceField({label, value, options, onChange, disabled = false}: {
  label: string;
  value: string;
  options: Choice[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find(option => option.value === value);
  return <>
    <Text style={styles.label}>{label}</Text>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${selected?.label ?? (value || `Choose ${label.toLowerCase()}`)}`}
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={() => setOpen(true)}
      style={[styles.select, disabled && styles.disabled]}
    >
      <Text style={styles.selectText}>{selected?.label ?? (value || `Choose ${label.toLowerCase()}`)}</Text>
      <Text style={styles.chevron}>⌄</Text>
    </Pressable>
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modal}>
          <Text accessibilityRole="header" style={styles.modalTitle}>{label}</Text>
          <ScrollView keyboardShouldPersistTaps="handled">
            {options.map(option => <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{checked: value === option.value}}
              onPress={() => {onChange(option.value); setOpen(false)}}
              style={styles.choice}
            >
              <Text style={styles.choiceText}>{value === option.value ? '✓ ' : ''}{option.label}</Text>
            </Pressable>)}
            {!options.length ? <Text style={styles.help}>No choices available.</Text> : null}
          </ScrollView>
          <ActionButton label="Cancel" secondary onPress={() => setOpen(false)}/>
        </View>
      </View>
    </Modal>
  </>;
}

function TextField({label, value, onChange, disabled = false, multiline = false, maxLength, keyboardType}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  multiline?: boolean;
  maxLength?: number;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
}) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      accessibilityLabel={label}
      editable={!disabled}
      maxLength={maxLength}
      multiline={multiline}
      numberOfLines={multiline ? 4 : 1}
      keyboardType={keyboardType ?? 'default'}
      value={value}
      onChangeText={onChange}
      style={[styles.input, multiline && styles.multiline, disabled && styles.disabled]}
    />
  </View>;
}

function CheckField({label, checked, onChange, disabled = false}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return <Pressable
    accessibilityRole="checkbox"
    accessibilityState={{checked, disabled}}
    disabled={disabled}
    onPress={() => onChange(!checked)}
    style={styles.checkRow}
  >
    <Text style={styles.checkMark}>{checked ? '☑' : '□'}</Text>
    <Text style={styles.bodyText}>{label}</Text>
  </Pressable>;
}

function Panel({title, children}: {title?: string; children: React.ReactNode}) {
  return <View style={styles.panel}>
    {title ? <Text accessibilityRole="header" style={styles.heading}>{title}</Text> : null}
    {children}
  </View>;
}

function Status({error, message}: {error: string; message: string}) {
  return <>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {message ? <Text accessibilityRole="alert" style={styles.success}>{message}</Text> : null}
  </>;
}

function usePending() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  async function run(operation: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await operation(controller.signal);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Request failed.');
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return {busy, error, message, setError, setMessage, run, active};
}

function classLabel(row: Row): string {
  return `${text(row, 'school')} · ${text(row, 'name')} · ${text(row, 'academic_year')}`;
}

function StudentLifecycle({base, token, tenant}: Omit<MobileAcademicToolsProps, 'page' | 'admin'>) {
  const [data, setData] = useState<LifecycleData>();
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [preview, setPreview] = useState<LifecyclePreview>();
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [documentId, setDocumentId] = useState('');
  const [decision, setDecision] = useState('VERIFIED');
  const [evidence, setEvidence] = useState('');
  const [reviewReason, setReviewReason] = useState('');
  const [history, setHistory] = useState<Row[]>([]);
  const runId = useRef('');
  const reviewId = useRef('');
  const {busy, error, message, setError, setMessage, run} = usePending();
  const path = (suffix = '') => tenantPath(tenant, 'student-lifecycle' + suffix);

  async function refresh(signal?: AbortSignal) {
    const value = await request<LifecycleData>(base, token, path(), 'GET', undefined, signal);
    if (!signal?.aborted) setData(value);
  }

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load student lifecycle records.');
    });
    return () => controller.abort();
  }, [base, token, tenant]);

  function resetPreview() {
    setPreview(undefined);
    setConfirmed(false);
    runId.current = '';
  }

  async function loadHistory(id: string) {
    setHistory([]);
    if (id) setHistory(await request<Row[]>(base, token, path(`/documents/${id}/reviews`)));
  }

  const classOptions = (data?.classes ?? []).map(row => ({value: text(row, 'id'), label: classLabel(row)}));
  const documentOptions = (data?.documents ?? []).map(row => ({
    value: text(row, 'id'),
    label: `${text(row, 'student_name')} · ${text(row, 'filename')} · ${text(row, 'decision')}`,
  }));

  return <View>
    <Panel title="Student lifecycle">
      <Text style={styles.bodyText}>Preview all active students and review the roster digest before confirming a batch promotion. Promotion requires a reason.</Text>
      <Status error={error} message={message}/>
      {!data ? <Text style={styles.help}>Loading lifecycle records…</Text> : <>
        <Text style={styles.subheading}>Batch promotion</Text>
        <ChoiceField label="Source class" value={source} options={classOptions} disabled={busy} onChange={value => {
          setSource(value);
          resetPreview();
        }}/>
        <ChoiceField label="Target class" value={target} options={classOptions.filter(option =>
          option.value !== source && !data.classes.find(row => text(row, 'id') === option.value)?.closed_at,
        )} disabled={busy} onChange={value => {
          setTarget(value);
          resetPreview();
        }}/>
        <ActionButton
          label="Preview promotion"
          disabled={busy || !source || !target || source === target}
          onPress={() => void run(async signal => {
            resetPreview();
            const result = await request<LifecyclePreview>(base, token, path('/promotions/preview'), 'POST', {
              sourceClassId: source,
              targetClassId: target,
            }, signal);
            if (!signal.aborted) {
              setPreview(result);
              runId.current = Crypto.randomUUID();
            }
          })}
        />
        {preview ? <View style={styles.inset}>
          <Text style={styles.subheading}>Roster preview · {preview.studentCount} active students</Text>
          <Text selectable style={styles.digest}>Roster digest: {preview.digest}</Text>
          {!preview.students.length ? <Text style={styles.help}>No active students are included.</Text> : preview.students.map(row =>
            <Text selectable key={text(row, 'id')} style={styles.bodyText}>{text(row, 'name')} · {text(row, 'admission_no')}</Text>,
          )}
          <TextField label="Promotion reason" value={reason} maxLength={500} disabled={busy} onChange={value => {
            setReason(value);
            setConfirmed(false);
          }}/>
          <CheckField label="I reviewed this roster and digest and approve the promotion." checked={confirmed} disabled={busy}
            onChange={setConfirmed}/>
          <ActionButton label="Commit promotion" disabled={busy || !confirmed || !reason.trim()} onPress={() => void run(async signal => {
            const result = await request<Row>(base, token, path('/promotions/commit'), 'POST', {
              requestId: runId.current,
              sourceClassId: source,
              targetClassId: target,
              digest: preview.digest,
              reason,
              confirmed: true,
            }, signal);
            if (!signal.aborted) {
              setMessage(`Promotion recorded: ${text(result, 'studentCount')} students.`);
              resetPreview();
              setReason('');
              await refresh(signal);
            }
          })}/>
        </View> : null}

        <Text style={styles.subheading}>Recent promotion runs</Text>
        {data.runs.length ? data.runs.map(row =>
          <Text selectable key={text(row, 'id')} style={styles.bodyText}>
            {text(row, 'created_at')} · {text(row, 'student_count')} students · {text(row, 'reason')}
          </Text>,
        ) : <Text style={styles.help}>No promotion runs.</Text>}

        <Text style={styles.subheading}>Document verification</Text>
        <Text style={styles.help}>Record a human review after checking the original evidence. This does not automatically verify authenticity.</Text>
        <ChoiceField label="Document" value={documentId} options={documentOptions} disabled={busy} onChange={value => {
          setDocumentId(value);
          reviewId.current = '';
          setEvidence('');
          setReviewReason('');
          void run(async () => loadHistory(value));
        }}/>
        {documentId ? <>
          <ChoiceField label="Decision" value={decision} options={[
            {value: 'VERIFIED', label: 'Verified'},
            {value: 'REJECTED', label: 'Rejected'},
          ]} disabled={busy} onChange={value => {
            setDecision(value);
            reviewId.current = '';
          }}/>
          <TextField label="Evidence reference" value={evidence} maxLength={200} disabled={busy} onChange={value => {
            setEvidence(value);
            reviewId.current = '';
          }}/>
          <TextField label="Review reason" value={reviewReason} maxLength={500} disabled={busy} onChange={value => {
            setReviewReason(value);
            reviewId.current = '';
          }}/>
          <ActionButton label="Record document review" disabled={busy || !evidence.trim() || !reviewReason.trim()} onPress={() => void run(async signal => {
            if (!reviewId.current) reviewId.current = Crypto.randomUUID();
            await request(base, token, path(`/documents/${documentId}/reviews`), 'POST', {
              requestId: reviewId.current,
              decision,
              evidenceReference: evidence,
              reason: reviewReason,
            }, signal);
            if (!signal.aborted) {
              setMessage('Document review recorded.');
              reviewId.current = '';
              setEvidence('');
              setReviewReason('');
              await refresh(signal);
              await loadHistory(documentId);
            }
          })}/>
          <Text style={styles.subheading}>Review history</Text>
          {history.length ? history.map(row =>
            <Text selectable key={text(row, 'id')} style={styles.bodyText}>
              {text(row, 'created_at')} · {text(row, 'decision')} · {text(row, 'evidence_reference')} · {text(row, 'reason')}
            </Text>,
          ) : <Text style={styles.help}>No reviews recorded.</Text>}
        </> : null}
      </>}
    </Panel>
  </View>;
}

function StudentCredentials({base, token, tenant, admin}: Omit<MobileAcademicToolsProps, 'page'>) {
  const [data, setData] = useState<CredentialData>();
  const [student, setStudent] = useState('');
  const [kind, setKind] = useState('BONAFIDE');
  const [expiry, setExpiry] = useState('');
  const [purpose, setPurpose] = useState('');
  const [selected, setSelected] = useState('');
  const [reason, setReason] = useState('');
  const [report, setReport] = useState<Report>();
  const requestId = useRef('');
  const {busy, error, message, setError, setMessage, run} = usePending();
  const path = (suffix = '') => tenantPath(tenant, 'student-credentials' + suffix);

  async function load(signal?: AbortSignal) {
    const value = await request<CredentialData>(base, token, path(), 'GET', undefined, signal);
    if (!signal?.aborted) setData(value);
  }

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load credentials.');
    });
    return () => controller.abort();
  }, [base, token, tenant]);

  const row = data?.credentials.find(value => value.id === selected);
  const studentOptions = (data?.students ?? []).map(value => ({
    value: text(value, 'id'),
    label: `${text(value, 'name')} · ${text(value, 'admission_no')}`,
  }));
  const credentialOptions = (data?.credentials ?? []).map(value => ({
    value: text(value, 'id'),
    label: `${text(value, 'student_name')} · ${text(value, 'kind')} · ${text(value, 'status')} · ${text(value, 'id').slice(0, 8)}`,
  }));

  return <View>
    <Panel title="Student certificates & identity">
      <Text style={styles.bodyText}>School-issued credentials have numbered, immutable details, expiry and revocation. Status verification and downloads remain subject to server authorization.</Text>
      <Status error={error} message={message}/>
      <ActionButton label="Refresh credentials" secondary disabled={busy} onPress={() => void run(load)}/>
      {admin ? <>
        <Text style={styles.subheading}>Issue credential</Text>
        <ChoiceField label="Student" value={student} options={studentOptions} disabled={busy} onChange={value => {
          requestId.current = '';
          setStudent(value);
        }}/>
        <ChoiceField label="Credential type" value={kind} options={[
          {value: 'BONAFIDE', label: 'Bonafide certificate'},
          {value: 'STUDENT_ID', label: 'Student identity credential'},
        ]} disabled={busy} onChange={value => {
          requestId.current = '';
          setKind(value);
        }}/>
        <TextField label="Expiry date (YYYY-MM-DD)" value={expiry} maxLength={10} disabled={busy} onChange={value => {
          requestId.current = '';
          setExpiry(value);
        }}/>
        <TextField label="Purpose" value={purpose} maxLength={200} disabled={busy} onChange={value => {
          requestId.current = '';
          setPurpose(value);
        }}/>
        <ActionButton label="Issue credential" disabled={busy || !data || !student || !/^\d{4}-\d{2}-\d{2}$/.test(expiry) || !purpose.trim()}
          onPress={() => void run(async signal => {
            if (!requestId.current) requestId.current = Crypto.randomUUID();
            await request(base, token, path(), 'POST', {
              requestId: requestId.current,
              studentId: student,
              kind,
              expiresOn: expiry,
              purpose,
            }, signal);
            if (!signal.aborted) {
              requestId.current = '';
              setPurpose('');
              setMessage('Credential issued.');
              await load(signal);
            }
          })}/>
      </> : null}

      <Text style={styles.subheading}>Issued credentials</Text>
      {!data ? <Text style={styles.help}>Loading credentials…</Text> : data.credentials.length
        ? <ChoiceField label="Credential" value={selected} options={credentialOptions} disabled={busy} onChange={value => {
          setSelected(value);
          setReport(undefined);
          setReason('');
        }}/>
        : <Text style={styles.help}>No credentials issued.</Text>}
      {row ? <>
        <Text selectable style={styles.bodyText}>Credential number: {selected}</Text>
        <Text selectable style={styles.bodyText}>Status: {text(row, 'status')}</Text>
        <Text selectable style={styles.bodyText}>Expires: {text(row, 'expires_on')}</Text>
        <ActionButton label="Verify current status" disabled={busy} onPress={() => void run(async signal => {
          const value = await request<Row>(base, token, path(`/${selected}`), 'GET', undefined, signal);
          if (!signal.aborted) {
            setReport(undefined);
            setMessage(`Current status: ${text(value, 'status')}`);
            await load(signal);
          }
        })}/>
        <ActionButton label="View accessible credential text" secondary disabled={busy || row.status !== 'VALID'} onPress={() => void run(async signal => {
          const value = await request<Report>(base, token, path(`/${selected}/download`) + '?format=json', 'GET', undefined, signal);
          if (!signal.aborted) setReport(value);
        })}/>
        {report ? <View style={styles.inset}>
          <Text accessibilityRole="header" style={styles.subheading}>{report.title}</Text>
          {report.lines.map((line, index) => <Text selectable key={index} style={styles.bodyText}>{line}</Text>)}
        </View> : null}
        {admin && row.status !== 'REVOKED' ? <>
          <TextField label="Revocation reason" value={reason} maxLength={500} disabled={busy} onChange={setReason}/>
          <ActionButton label="Revoke credential" disabled={busy || !reason.trim()} onPress={() => void run(async signal => {
            await request(base, token, path(`/${selected}/revoke`), 'POST', {reason}, signal);
            if (!signal.aborted) {
              setReport(undefined);
              setReason('');
              setMessage('Credential revoked.');
              await load(signal);
            }
          })}/>
        </> : null}
      </> : null}
    </Panel>
  </View>;
}

function QuestionBank({base, token, tenant, admin}: Omit<MobileAcademicToolsProps, 'page'>) {
  const [data, setData] = useState<BankData>();
  const [draft, setDraft] = useState({...blankQuestion});
  const [previous, setPrevious] = useState('');
  const [filter, setFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState('');
  const [decision, setDecision] = useState('APPROVED');
  const [reason, setReason] = useState('');
  const requestId = useRef('');
  const {busy, error, message, setError, setMessage, run, active} = usePending();

  async function load(signal?: AbortSignal) {
    const query: Record<string, string> = {offset: String(offset)};
    if (filter) query.classId = filter;
    const value = await request<BankData>(base, token, tenantQueryPath(tenant, 'question-bank', query), 'GET', undefined, signal);
    if (!signal?.aborted) setData(value);
  }

  useEffect(() => {
    const controller = new AbortController();
    setData(undefined);
    setSelected('');
    load(controller.signal).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load question bank.');
    });
    return () => controller.abort();
  }, [base, token, tenant, filter, offset]);

  const selectedRow = data?.rows.find(row => row.id === selected);
  const classRow = data?.classes.find(row => row.id === draft.classId);
  const classOptions = (data?.classes ?? []).map(row => ({
    value: text(row, 'id'),
    label: `${text(row, 'name')} · ${text(row, 'academic_year')}`,
  }));
  const subjectOptions = (data?.subjects ?? []).filter(row => row.school_id === classRow?.school_id).map(row => ({
    value: text(row, 'id'),
    label: text(row, 'name'),
  }));

  function update(field: keyof typeof blankQuestion, value: string) {
    requestId.current = '';
    setDraft(current => ({...current, [field]: value, ...(field === 'classId' ? {subjectId: ''} : {})}));
  }

  return <View>
    <Panel title="Question bank">
      <Text style={styles.bodyText}>Create class-specific questions and model answers. Administrators review each immutable version.</Text>
      <Status error={error} message={message}/>
      <Text style={styles.subheading}>{previous ? 'Create revised version' : 'Create question'}</Text>
      <ChoiceField label="Question class" value={draft.classId} options={classOptions} disabled={busy || !!previous}
        onChange={value => update('classId', value)}/>
      <ChoiceField label="Question subject" value={draft.subjectId} options={subjectOptions} disabled={busy || !!previous}
        onChange={value => update('subjectId', value)}/>
      <ChoiceField label="Question type" value={draft.kind} options={[
        {value: 'DESCRIPTIVE', label: 'Descriptive'},
        {value: 'OBJECTIVE', label: 'Objective'},
      ]} disabled={busy} onChange={value => update('kind', value)}/>
      <ChoiceField label="Difficulty" value={draft.difficulty} options={['EASY', 'MEDIUM', 'HARD'].map(value => ({value, label: value}))}
        disabled={busy} onChange={value => update('difficulty', value)}/>
      <TextField label="Topic" value={draft.topic} maxLength={120} disabled={busy} onChange={value => update('topic', value)}/>
      <TextField label="Marks (1–100)" value={draft.marks} maxLength={3} keyboardType="numeric" disabled={busy}
        onChange={value => update('marks', value)}/>
      <TextField label="Question text" value={draft.prompt} maxLength={2000} multiline disabled={busy}
        onChange={value => update('prompt', value)}/>
      <TextField label="Model answer / marking guidance" value={draft.answer} maxLength={2000} multiline disabled={busy}
        onChange={value => update('answer', value)}/>
      <ActionButton label={previous ? 'Save revised question for review' : 'Save question version'} disabled={
        busy || !data || !draft.classId || !draft.subjectId || !draft.topic.trim() || !draft.prompt.trim()
        || !draft.answer.trim() || !/^\d{1,3}$/.test(draft.marks) || Number(draft.marks) < 1 || Number(draft.marks) > 100
      } onPress={() => void run(async signal => {
        if (!requestId.current) requestId.current = Crypto.randomUUID();
        await request(base, token, tenantPath(tenant, 'question-bank'), 'POST', {
          ...draft,
          marks: Number(draft.marks),
          requestId: requestId.current,
          previousVersionId: previous || null,
        }, signal);
        if (!signal.aborted) {
          requestId.current = '';
          setDraft({...blankQuestion});
          setPrevious('');
          setMessage('Question version saved for review.');
          await load(signal);
        }
      })}/>
      {previous ? <ActionButton label="Cancel revision" secondary disabled={busy} onPress={() => {
        requestId.current = '';
        setDraft({...blankQuestion});
        setPrevious('');
      }}/> : null}

      <Text style={styles.subheading}>Question versions</Text>
      <ChoiceField label="Filter class" value={filter} options={[
        {value: '', label: 'All authorized classes'},
        ...classOptions,
      ]} disabled={busy} onChange={value => {
        setFilter(value);
        setOffset(0);
      }}/>
      <ActionButton label="Refresh bank" secondary disabled={busy} onPress={() => void run(load)}/>
      {!data ? <Text style={styles.help}>Loading question versions…</Text> : <>
        <ChoiceField label="Question version" value={selected} options={data.rows.map(row => ({
          value: text(row, 'id'),
          label: `${text(row, 'topic')} · ${text(row, 'class_name')} · v${text(row, 'version')} · ${text(row, 'decision')}`,
        }))} disabled={busy} onChange={value => {
          setSelected(value);
          setReason('');
        }}/>
        <View style={styles.pagination}>
          <ActionButton label="Previous page" secondary disabled={busy || offset === 0} onPress={() => setOffset(value => Math.max(0, value - 50))}/>
          <Text style={styles.bodyText}>Page {offset / 50 + 1}</Text>
          <ActionButton label="Next page" secondary disabled={busy || !data.hasMore} onPress={() => setOffset(value => value + 50)}/>
        </View>
      </>}
      {selectedRow ? <>
        <Text accessibilityRole="header" style={styles.subheading}>{text(selectedRow, 'topic')} · v{text(selectedRow, 'version')}</Text>
        <Text selectable style={styles.bodyText}>{text(selectedRow, 'prompt')}</Text>
        <Text selectable style={styles.bodyText}>Model answer: {text(selectedRow, 'answer')}</Text>
        <Text style={styles.bodyText}>{text(selectedRow, 'marks')} marks · {text(selectedRow, 'difficulty')} · {text(selectedRow, 'decision')}</Text>
        <ActionButton label="Revise question" secondary disabled={busy} onPress={() => {
          requestId.current = '';
          setPrevious(text(selectedRow, 'id'));
          setDraft({
            classId: text(selectedRow, 'class_id'),
            subjectId: text(selectedRow, 'subject_id'),
            kind: text(selectedRow, 'kind'),
            difficulty: text(selectedRow, 'difficulty'),
            topic: text(selectedRow, 'topic'),
            prompt: text(selectedRow, 'prompt'),
            answer: text(selectedRow, 'answer'),
            marks: text(selectedRow, 'marks'),
          });
        }}/>
        {admin && selectedRow.decision === 'PENDING' ? <>
          <ChoiceField label="Review decision" value={decision} options={[
            {value: 'APPROVED', label: 'Approve'},
            {value: 'REJECTED', label: 'Reject'},
          ]} disabled={busy} onChange={setDecision}/>
          <TextField label="Review reason" value={reason} maxLength={500} disabled={busy} onChange={setReason}/>
          <ActionButton label="Record admin review" disabled={busy || !reason.trim()} onPress={() => void run(async signal => {
            await request(base, token, tenantPath(tenant, `question-bank/${selected}/review`), 'POST', {decision, reason}, signal);
            if (!signal.aborted) {
              setMessage('Review recorded.');
              setReason('');
              await load(signal);
            }
          })}/>
        </> : null}
      </> : null}
    </Panel>
  </View>;
}

function QuestionPapers({base, token, tenant}: Omit<MobileAcademicToolsProps, 'page' | 'admin'>) {
  const [data, setData] = useState<PaperData>();
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('60');
  const [instructions, setInstructions] = useState('Answer all questions.');
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [paperId, setPaperId] = useState('');
  const [paperReport, setPaperReport] = useState<Report>();
  const [markingGuide, setMarkingGuide] = useState<Report>();
  const [offset, setOffset] = useState(0);
  const requestId = useRef('');
  const {busy, error, message, setError, setMessage, run} = usePending();
  const path = (suffix = '') => tenantPath(tenant, 'question-papers' + suffix);

  async function load(signal: AbortSignal) {
    const query: Record<string, string> = {offset: String(offset)};
    if (classId) query.classId = classId;
    if (subjectId) query.subjectId = subjectId;
    const value = await request<PaperData>(base, token, tenantQueryPath(tenant, 'question-papers', query), 'GET', undefined, signal);
    if (!signal.aborted) setData(value);
  }

  useEffect(() => {
    const controller = new AbortController();
    setData(undefined);
    setPaperId('');
    setPaperReport(undefined);
    setMarkingGuide(undefined);
    load(controller.signal).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load question papers.');
    });
    return () => controller.abort();
  }, [base, token, tenant, classId, subjectId, offset]);

  function changed() {
    requestId.current = '';
    setConfirmed(false);
  }

  const selectedClass = data?.classes.find(row => row.id === classId);
  const classOptions = (data?.classes ?? []).map(row => ({
    value: text(row, 'id'),
    label: `${text(row, 'name')} · ${text(row, 'academic_year')}`,
  }));
  const subjectOptions = (data?.subjects ?? []).filter(row => row.school_id === selectedClass?.school_id).map(row => ({
    value: text(row, 'id'),
    label: text(row, 'name'),
  }));
  const questions = (data?.questions ?? []).filter(row =>
    row.decision === 'APPROVED' && row.class_id === classId && row.subject_id === subjectId,
  );
  const chosenQuestions = selected.map(id => questions.find(row => text(row, 'id') === id)).filter((row): row is Row => !!row);
  const totalMarks = chosenQuestions.reduce((total, row) => total + Number(row.marks), 0);
  const reportPath = (answerKey: boolean) => tenantQueryPath(tenant, `question-papers/${paperId}/download`, {
    answerKey: String(answerKey),
    format: 'json',
  });

  return <View>
    <Panel title="Approved question paper builder">
      <Text style={styles.bodyText}>Assemble a confidential printable paper from approved question versions. Marking guides are shown separately and remain confidential staff records.</Text>
      <Status error={error} message={message}/>
      <ChoiceField label="Paper class" value={classId} options={classOptions} disabled={busy} onChange={value => {
        changed();
        setClassId(value);
        setSubjectId('');
        setSelected([]);
        setOffset(0);
      }}/>
      <ChoiceField label="Paper subject" value={subjectId} options={subjectOptions} disabled={busy || !classId} onChange={value => {
        changed();
        setSubjectId(value);
        setSelected([]);
        setOffset(0);
      }}/>
      <ActionButton label="Refresh papers" secondary disabled={busy} onPress={() => void run(load)}/>
      {classId && subjectId && data ? <>
        <Text style={styles.subheading}>Build paper</Text>
        <TextField label="Paper title" value={title} maxLength={150} disabled={busy} onChange={value => {changed(); setTitle(value)}}/>
        <TextField label="Duration (minutes, 1–480)" value={duration} maxLength={3} keyboardType="numeric" disabled={busy}
          onChange={value => {changed(); setDuration(value)}}/>
        <TextField label="Paper instructions" value={instructions} maxLength={500} multiline disabled={busy}
          onChange={value => {changed(); setInstructions(value)}}/>
        <Text style={styles.subheading}>Approved questions · maximum 50</Text>
        {!questions.length ? <Text style={styles.help}>No approved question versions for this class and subject.</Text> : questions.map(question => {
          const id = text(question, 'id');
          const checked = selected.includes(id);
          const key = question.question_key;
          const duplicateVersion = key != null && questions.some(other =>
            other.question_key === key && selected.includes(text(other, 'id')) && other.id !== question.id,
          );
          const atLimit = !checked && selected.length >= 50;
          const blocked = busy || atLimit || duplicateVersion;
          return <Pressable
            key={id}
            accessibilityRole="checkbox"
            accessibilityLabel={`${text(question, 'topic')} version ${text(question, 'version')}, ${text(question, 'marks')} marks`}
            accessibilityState={{checked, disabled: blocked}}
            disabled={blocked}
            onPress={() => {
              changed();
              setSelected(current => checked ? current.filter(value => value !== id) : [...current, id]);
            }}
            style={[styles.questionOption, blocked && !checked && styles.disabled]}
          >
            <Text style={styles.checkMark}>{checked ? '☑' : '□'}</Text>
            <Text style={styles.questionText}>
              {text(question, 'topic')} · v{text(question, 'version')} · {text(question, 'marks')} marks · {text(question, 'prompt')}
              {duplicateVersion ? ' · Another version of this question is selected' : ''}
              {atLimit ? ' · Maximum 50 questions' : ''}
            </Text>
          </Pressable>;
        })}
        <Text accessibilityRole="summary" style={styles.total}>{selected.length} questions · {totalMarks} total marks. Questions are ordered by selection.</Text>
        <CheckField label={`I reviewed the selected questions and confirm the total of ${totalMarks} marks.`} checked={confirmed} disabled={busy}
          onChange={setConfirmed}/>
        <ActionButton label="Create question paper" disabled={busy || !confirmed || !selected.length || selected.length > 50
          || !title.trim() || !/^\d{1,3}$/.test(duration) || Number(duration) < 1 || Number(duration) > 480 || !instructions.trim()}
          onPress={() => void run(async signal => {
            if (!requestId.current) requestId.current = Crypto.randomUUID();
            await request(base, token, path(), 'POST', {
              requestId: requestId.current,
              classId,
              subjectId,
              title,
              durationMinutes: Number(duration),
              instructions,
              questionIds: selected,
              confirmed,
            }, signal);
            if (!signal.aborted) {
              requestId.current = '';
              setTitle('');
              setSelected([]);
              setConfirmed(false);
              setMessage('Question paper created.');
              await load(signal);
            }
          })}/>
      </> : null}

      <Text style={styles.subheading}>Saved papers</Text>
      {!data ? <Text style={styles.help}>Loading saved papers…</Text> : <>
        <ChoiceField label="Saved paper" value={paperId} options={data.papers.map(row => ({
          value: text(row, 'id'),
          label: `${text(row, 'title')} · ${text(row, 'class_name')} · ${text(row, 'total_marks')} marks`,
        }))} disabled={busy} onChange={value => {
          setPaperId(value);
          setPaperReport(undefined);
          setMarkingGuide(undefined);
        }}/>
        <View style={styles.pagination}>
          <ActionButton label="Previous page" secondary disabled={busy || offset === 0} onPress={() => setOffset(value => Math.max(0, value - 50))}/>
          <Text style={styles.bodyText}>Page {offset / 50 + 1}</Text>
          <ActionButton label="Next page" secondary disabled={busy || !data.hasMore} onPress={() => setOffset(value => value + 50)}/>
        </View>
      </>}
      {paperId ? <>
        <ActionButton label="View question paper text" disabled={busy} onPress={() => void run(async signal => {
          const value = await request<Report>(base, token, reportPath(false), 'GET', undefined, signal);
          if (!signal.aborted) {
            setPaperReport(value);
            setMarkingGuide(undefined);
          }
        })}/>
        {paperReport ? <View style={styles.inset}>
          <Text accessibilityRole="header" style={styles.subheading}>{paperReport.title}</Text>
          {paperReport.lines.map((line, index) => <Text selectable key={index} style={styles.bodyText}>{line}</Text>)}
        </View> : null}
        <ActionButton label="View confidential marking guide separately" secondary disabled={busy} onPress={() => void run(async signal => {
          const value = await request<Report>(base, token, reportPath(true), 'GET', undefined, signal);
          if (!signal.aborted) {
            setMarkingGuide(value);
            setPaperReport(undefined);
          }
        })}/>
        {markingGuide ? <View accessibilityLabel="Confidential marking guide" style={[styles.inset, styles.confidential]}>
          <Text accessibilityRole="header" style={styles.subheading}>Confidential marking guide · {markingGuide.title}</Text>
          {markingGuide.lines.map((line, index) => <Text selectable key={index} style={styles.bodyText}>{line}</Text>)}
        </View> : null}
      </> : null}
    </Panel>
  </View>;
}

export function MobileAcademicTools(props: MobileAcademicToolsProps) {
  const key = `${props.page}-${props.tenant}`;
  if (props.page === 'student-lifecycle') return <StudentLifecycle key={key} base={props.base} token={props.token} tenant={props.tenant}/>;
  if (props.page === 'student-credentials') return <StudentCredentials key={key} {...props}/>;
  if (props.page === 'question-bank') return <QuestionBank key={key} {...props}/>;
  return <QuestionPapers key={key} base={props.base} token={props.token} tenant={props.tenant}/>;
}

const styles = StyleSheet.create({
  panel: {backgroundColor: 'white', borderRadius: 14, padding: 16, marginVertical: 8, borderWidth: 1, borderColor: '#dde4ee'},
  heading: {fontSize: 20, fontWeight: '700', color: '#18253a', marginBottom: 8},
  subheading: {fontSize: 16, fontWeight: '700', color: '#263850', marginTop: 16, marginBottom: 6},
  bodyText: {fontSize: 14, lineHeight: 20, color: '#263850', marginVertical: 3},
  help: {fontSize: 12, color: '#52647a', marginVertical: 5},
  label: {fontSize: 13, fontWeight: '600', color: '#35465e', marginBottom: 5},
  field: {marginVertical: 5},
  input: {borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, color: '#18253a', backgroundColor: 'white', minHeight: 42},
  multiline: {minHeight: 90, textAlignVertical: 'top'},
  select: {minHeight: 42, borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'white'},
  selectText: {color: '#18253a', flex: 1},
  chevron: {color: '#3155a6', fontSize: 18, paddingLeft: 8},
  button: {backgroundColor: '#3155a6', padding: 12, borderRadius: 9, alignItems: 'center', marginTop: 8},
  buttonText: {color: 'white', fontWeight: '700'},
  secondaryButton: {backgroundColor: 'white', borderWidth: 1, borderColor: '#cdd5e0'},
  secondaryButtonText: {color: '#263850'},
  disabled: {opacity: 0.5},
  error: {color: '#812519', backgroundColor: '#ffe9e7', padding: 10, borderRadius: 8, marginTop: 8},
  success: {color: '#175b3a', backgroundColor: '#e7f6ec', padding: 10, borderRadius: 8, marginTop: 8},
  checkRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 8},
  checkMark: {fontSize: 20, color: '#3155a6'},
  inset: {backgroundColor: '#f5f7fb', borderRadius: 10, padding: 12, marginTop: 10},
  digest: {fontFamily: 'monospace', color: '#18253a', marginVertical: 7},
  pagination: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginVertical: 6},
  modalBackdrop: {flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end'},
  modal: {maxHeight: '80%', backgroundColor: 'white', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18},
  modalTitle: {fontSize: 18, fontWeight: '700', marginBottom: 12, color: '#18253a'},
  choice: {paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#e5eaf0'},
  choiceText: {fontSize: 15, color: '#18253a'},
  questionOption: {flexDirection: 'row', alignItems: 'flex-start', borderTopWidth: 1, borderTopColor: '#e5eaf0', paddingVertical: 9, gap: 7},
  questionText: {flex: 1, color: '#263850', fontSize: 14, lineHeight: 20},
  total: {fontWeight: '700', color: '#18253a', marginTop: 8},
  confidential: {borderWidth: 1, borderColor: '#9b5b39'},
});
