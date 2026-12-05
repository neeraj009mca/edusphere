import React, {useEffect, useRef, useState} from 'react';
import {Alert, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {display, request, tenantPath, type Row} from '../../packages/shared/api';

type Props = {page: 'front-office' | 'school-engagement'; base: string; token: string; tenant: string; role: string};
type Form = Record<string, string>;
type Workspace = {
  role: string;
  schools: Row[];
  calendar: Row[];
  students?: Row[];
  classes?: Row[];
  leaves?: Row[];
  slots?: Row[];
  bookings?: Row[];
};

const value = (row: Row, key: string) => String(row[key] ?? '');
const stamp = (input: unknown) => {
  const date = new Date(String(input));
  return Number.isNaN(date.getTime()) ? String(input ?? '') : date.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'}) + ' IST';
};
const validDate = (input: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return false;
  const date = new Date(input + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === input;
};
const validDateTime = (input: string) => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input) || !validDate(input.slice(0, 10))) return false;
  const [hours, minutes] = input.slice(11).split(':').map(Number);
  return hours < 24 && minutes < 60;
};

function Button({label, onPress, disabled = false, secondary = false}: {label: string; onPress: () => void; disabled?: boolean; secondary?: boolean}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondary, disabled && styles.disabled]}>
    <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
  </Pressable>;
}

function Field({label, value: text, onChange, disabled, maxLength = 150, placeholder, multiline = false}: {
  label: string; value: string; onChange: (text: string) => void; disabled: boolean; maxLength?: number; placeholder?: string; multiline?: boolean;
}) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} maxLength={maxLength} editable={!disabled} value={text} onChangeText={onChange}
      placeholder={placeholder} multiline={multiline} textAlignVertical={multiline ? 'top' : 'center'}
      style={[styles.input, multiline && styles.multiline]}/>
  </View>;
}

function Choice({label, rows, selected, onSelect, disabled, labelFor}: {
  label: string; rows: Row[]; selected: string; onSelect: (id: string) => void; disabled: boolean; labelFor?: (row: Row) => string;
}) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    {!rows.length ? <Text style={styles.note}>No options available.</Text> : rows.map(row => {
      const id = value(row, 'id');
      const title = labelFor ? labelFor(row) : value(row, 'name') || value(row, 'class_name');
      return <Pressable key={id} accessibilityRole="radio" accessibilityLabel={title} accessibilityState={{checked: selected === id, disabled}}
        disabled={disabled} onPress={() => onSelect(id)} style={[styles.choice, selected === id && styles.selected, disabled && styles.disabled]}>
        <Text style={styles.value}>{title}</Text>
      </Pressable>;
    })}
  </View>;
}

function Record({title, lines, children}: {title: string; lines: string[]; children?: React.ReactNode}) {
  return <View style={styles.record}>
    <Text accessibilityRole="header" style={styles.recordTitle}>{title}</Text>
    {lines.filter(Boolean).map((line, index) => <Text key={index} style={styles.value}>{line}</Text>)}
    {children}
  </View>;
}

function Tabs({items, active, onSelect, disabled}: {items: [string, string][]; active: string; onSelect: (key: string) => void; disabled: boolean}) {
  return <View style={styles.tabs}>{items.map(([key, title]) => <Pressable key={key} accessibilityRole="button"
    accessibilityState={{selected: active === key, disabled}} disabled={disabled} onPress={() => onSelect(key)}
    style={[styles.tab, active === key && styles.tabActive, disabled && styles.disabled]}>
    <Text style={[styles.secondaryText, active === key && styles.tabTextActive]}>{title}</Text>
  </Pressable>)}</View>;
}

function confirm(message: string, onConfirm: () => void) {
  Alert.alert('Please confirm', message, [
    {text: 'Keep', style: 'cancel'},
    {text: 'Confirm', style: 'destructive', onPress: onConfirm},
  ]);
}

function FrontOffice({base, token, tenant}: Omit<Props, 'page' | 'role'>) {
  const [data, setData] = useState<{schools: Row[]; visits: Row[]; inquiries: Row[]} | null>(null);
  const [tab, setTab] = useState('visits');
  const [form, setForm] = useState<Form>({});
  const [selected, setSelected] = useState('');
  const [history, setHistory] = useState<Row[] | null>(null);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const pending = useRef<AbortController | null>(null);
  const path = (suffix = '') => tenantPath(tenant, 'front-office' + suffix);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError('');
    request<{schools: Row[]; visits: Row[]; inquiries: Row[]}>(base, token, path(), 'GET', undefined, controller.signal)
      .then(result => {if (!controller.signal.aborted) setData(result)})
      .catch(reason => {if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Front office could not be loaded.')});
    return () => controller.abort();
  }, [base, token, tenant, revision]);
  useEffect(() => () => pending.current?.abort(), []);

  const set = (key: string, text: string) => setForm(current => ({...current, [key]: text}));
  async function run(suffix: string, body?: Row, read = false) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await request<Row | Row[]>(base, token, path(suffix), read ? 'GET' : 'POST', body, controller.signal);
      if (!controller.signal.aborted) {
        if (read) setHistory(result as Row[]);
        else {
          setMessage('Saved successfully.');
          setForm({});
          setHistory(null);
          setSelected('');
          setRevision(current => current + 1);
        }
      }
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'The request failed.');
    } finally {
      if (pending.current === controller) pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  function required(keys: string[]) {
    if (keys.some(key => !form[key]?.trim())) {setError('Complete all required fields.'); return false;}
    setError('');
    return true;
  }
  const chosen = data?.inquiries.find(row => value(row, 'id') === selected);
  const followupFields = <View style={styles.panel}>
    <Field label="Follow-up note" value={form.note || ''} disabled={busy} maxLength={500} onChange={text => set('note', text)}/>
    <Field label="Next contact date (YYYY-MM-DD, optional)" value={form.nextContactOn || ''} disabled={busy} maxLength={10} placeholder="YYYY-MM-DD" onChange={text => set('nextContactOn', text)}/>
    <Button label="Save follow-up" disabled={busy} onPress={() => {
      if (!required(['note'])) return;
      if (form.nextContactOn && !validDate(form.nextContactOn)) {setError('Enter a valid next contact date.'); return;}
      void run('/inquiries/' + selected + '/followups', {note: form.note.trim(), nextContactOn: form.nextContactOn || ''});
    }}/>
  </View>;

  return <View style={styles.card}>
    <Text style={styles.title}>Front office and admissions</Text>
    <Text style={styles.note}>Visitor register and admission inquiry follow-up. Avoid entering government ID numbers or unnecessary personal information.</Text>
    <Button label="Refresh front office" secondary disabled={busy} onPress={() => {setHistory(null); setRevision(current => current + 1);}}/>
    <Tabs active={tab} disabled={busy} items={[['visits', 'Visitor register'], ['inquiries', 'Admission inquiries']]}
      onSelect={key => {setTab(key); setForm({}); setSelected(''); setHistory(null); setError(''); setMessage('');}}/>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {message ? <Text accessibilityLiveRegion="polite" style={styles.success}>{message}</Text> : null}
    {busy ? <Text accessibilityLiveRegion="polite" style={styles.note}>Saving or loading…</Text> : null}
    {!data ? <Text accessibilityLiveRegion="polite" style={styles.note}>Front office unavailable or loading.</Text> : tab === 'visits' ? <>
      <Text accessibilityRole="header" style={styles.heading}>Check in a visitor</Text>
      <Choice label="School" rows={data.schools} selected={form.schoolId || ''} disabled={busy} onSelect={id => set('schoolId', id)}/>
      <Field label="Visitor name" value={form.visitorName || ''} disabled={busy} onChange={text => set('visitorName', text)}/>
      <Field label="Purpose of visit" value={form.purpose || ''} disabled={busy} maxLength={200} onChange={text => set('purpose', text)}/>
      <Field label="Host / department" value={form.hostName || ''} disabled={busy} onChange={text => set('hostName', text)}/>
      <Button label="Check in" disabled={busy} onPress={() => {
        if (required(['schoolId', 'visitorName', 'purpose', 'hostName'])) void run('/visits', {
          schoolId: form.schoolId, visitorName: form.visitorName.trim(), purpose: form.purpose.trim(), hostName: form.hostName.trim(),
        });
      }}/>
      <Text accessibilityRole="header" style={styles.heading}>Visitor register</Text>
      {data.visits.length ? data.visits.map(row => <Record key={value(row, 'id')} title={value(row, 'visitor_name')}
        lines={[`${value(row, 'school_name')} · ${value(row, 'purpose')} · ${value(row, 'host_name')}`,
          `In: ${stamp(row.checked_in_at)} · Out: ${row.checked_out_at ? stamp(row.checked_out_at) : '—'}`]}>
        {row.checked_out_at ? <Text style={styles.note}>Checked out</Text> : <Button label="Check out" secondary disabled={busy}
          onPress={() => confirm('Check this visitor out?', () => void run('/visits/' + value(row, 'id') + '/checkout', {}))}/>}
      </Record>) : <Text style={styles.note}>No visitor records.</Text>}
    </> : <>
      <Text accessibilityRole="header" style={styles.heading}>Record an admission inquiry</Text>
      <Choice label="School" rows={data.schools} selected={form.schoolId || ''} disabled={busy} onSelect={id => set('schoolId', id)}/>
      <Field label="Applicant name" value={form.applicantName || ''} disabled={busy} onChange={text => set('applicantName', text)}/>
      <Field label="Guardian contact (phone or email)" value={form.contact || ''} disabled={busy} onChange={text => set('contact', text)}/>
      <Field label="Requested grade" value={form.requestedGrade || ''} disabled={busy} maxLength={60} onChange={text => set('requestedGrade', text)}/>
      <Button label="Record inquiry" disabled={busy} onPress={() => {
        if (required(['schoolId', 'applicantName', 'contact', 'requestedGrade'])) void run('/inquiries', {
          schoolId: form.schoolId, applicantName: form.applicantName.trim(), contact: form.contact.trim(), requestedGrade: form.requestedGrade.trim(),
        });
      }}/>
      <Text accessibilityRole="header" style={styles.heading}>Admission inquiries</Text>
      {data.inquiries.length ? data.inquiries.map(row => <Record key={value(row, 'id')} title={value(row, 'applicant_name')}
        lines={[`${value(row, 'school_name')} · ${value(row, 'requested_grade')} · ${value(row, 'contact')}`,
          `Status: ${value(row, 'status')}${row.next_contact_on ? ' · Follow up: ' + value(row, 'next_contact_on') : ''}`,
          row.application_id ? 'Application ID: ' + value(row, 'application_id') : '']}>
        <Button label="View follow-ups" secondary disabled={busy} onPress={() => {
          setSelected(value(row, 'id')); setHistory(null); setError(''); setMessage('');
          void run('/inquiries/' + value(row, 'id') + '/followups', undefined, true);
        }}/>
      </Record>) : <Text style={styles.note}>No admission inquiries.</Text>}
      {chosen ? <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.heading}>Inquiry: {value(chosen, 'applicant_name')}</Text>
        {history?.map(item => <Text key={value(item, 'id')} style={styles.value}>
          {stamp(item.created_at)} · {value(item, 'note')}{item.next_contact_on ? ' · Next: ' + value(item, 'next_contact_on') : ''}
        </Text>)}
        {history?.length === 0 ? <Text style={styles.note}>No follow-ups recorded.</Text> : null}
        {['NEW', 'CONTACTED'].includes(value(chosen, 'status')) ? <>
          {followupFields}
          <Field label="Application reference" value={form.reference || ''} disabled={busy} maxLength={60} onChange={text => set('reference', text)}/>
          <Button label="Convert to application" secondary disabled={busy} onPress={() => {
            if (!required(['reference'])) return;
            confirm('Create a pending admission application? This does not enroll the student.', () =>
              void run('/inquiries/' + selected + '/convert', {reference: form.reference.trim()}));
          }}/>
          <Field label="Reason for closing inquiry" value={form.closeReason || ''} disabled={busy} maxLength={500} onChange={text => set('closeReason', text)}/>
          <Button label="Close inquiry" secondary disabled={busy} onPress={() => {
            if (!required(['closeReason'])) return;
            confirm('Close this admission inquiry?', () => void run('/inquiries/' + selected + '/close', {reason: form.closeReason.trim()}));
          }}/>
        </> : null}
      </View> : null}
    </>}
  </View>;
}

function Engagement({base, token, tenant, role}: Omit<Props, 'page'>) {
  const [data, setData] = useState<Workspace | null>(null);
  const [tab, setTab] = useState('calendar');
  const [form, setForm] = useState<Form>({});
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [profile, setProfile] = useState<Row | null>(null);
  const [decision, setDecision] = useState<{id: string; status: string} | null>(null);
  const pending = useRef<AbortController | null>(null);
  const admin = role === 'ADMIN', teacher = role === 'TEACHER', parent = role === 'PARENT';
  const family = parent || role === 'STUDENT';
  const path = (suffix = '') => tenantPath(tenant, 'engagement' + suffix);

  useEffect(() => {
    const controller = new AbortController();
    setData(null); setError('');
    request<Workspace>(base, token, path(), 'GET', undefined, controller.signal)
      .then(result => {if (!controller.signal.aborted) setData(result)})
      .catch(() => {if (!controller.signal.aborted) setError('Family services could not be loaded. Refresh or verify the API version.')});
    return () => controller.abort();
  }, [base, token, tenant, revision]);
  useEffect(() => () => pending.current?.abort(), []);
  const set = (key: string, text: string) => setForm(current => ({...current, [key]: text}));
  const rows = data?.students ?? [];

  async function action(suffix: string, method: string, body?: Row, read = false) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await request<Row>(base, token, path(suffix), method, body, controller.signal);
      if (!controller.signal.aborted) {
        if (read) setProfile(result);
        else {setMessage('Saved successfully.'); setForm({}); setDecision(null); setRevision(current => current + 1);}
      }
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'The request failed.');
    } finally {
      if (pending.current === controller) pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  function required(keys: string[]) {
    if (keys.some(key => !form[key]?.trim())) {setError('Complete all required fields.'); return false;}
    setError('');
    return true;
  }
  function dateRange(from: string, to: string) {
    if (!validDate(from) || !validDate(to) || from > to) {setError('Enter valid dates, with the end date on or after the start date.'); return false;}
    return true;
  }
  const selectStudent = (id: string) => {set('studentId', id); set('slotId', ''); setProfile(null);};
  const pick = (label: string, options: Row[], field: string, labelFor?: (row: Row) => string) =>
    <Choice label={label} rows={options} selected={form[field] || ''} disabled={busy} onSelect={id => field === 'studentId' ? selectStudent(id) : set(field, id)} labelFor={labelFor}/>;
  const input = (label: string, field: string, maxLength = 150, multiline = false, placeholder?: string) =>
    <Field label={label} value={form[field] || ''} disabled={busy} maxLength={maxLength} multiline={multiline} placeholder={placeholder} onChange={text => set(field, text)}/>;
  const tabs: [string, string][] = [['calendar', 'School calendar'],
    ...(admin || family ? [['leave', 'Student leave'], ['profile', 'Student profile']] as [string, string][] : []),
    ...(admin || teacher || parent ? [['meetings', 'Parent-teacher meetings']] as [string, string][] : [])];

  return <View style={styles.card}>
    <Text style={styles.title}>Calendar and family services</Text>
    <Text style={styles.note}>School events, student leave, meeting appointments and authorized student information.</Text>
    <Button label="Refresh services" secondary disabled={busy} onPress={() => setRevision(current => current + 1)}/>
    <Tabs active={tab} disabled={busy} items={tabs} onSelect={key => {setTab(key); setForm({}); setProfile(null); setError(''); setMessage(''); setDecision(null);}}/>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {message ? <Text accessibilityLiveRegion="polite" style={styles.success}>{message}</Text> : null}
    {busy ? <Text accessibilityLiveRegion="polite" style={styles.note}>Saving or loading…</Text> : null}
    {!data ? <Text accessibilityLiveRegion="polite" style={styles.note}>Services unavailable or loading.</Text> : <>
      {tab === 'calendar' ? <>
        <Text accessibilityRole="header" style={styles.heading}>School events and holidays</Text>
        {admin ? <View style={styles.panel}>
          <Text style={styles.subheading}>Publish a calendar event</Text>
          {pick('School', data.schools, 'schoolId')}
          {input('Event title', 'title')}
          <Text style={styles.label}>Category</Text>
          <View style={styles.inline}>{['EVENT', 'HOLIDAY', 'EXAM', 'MEETING', 'OTHER'].map(kind =>
            <Pressable key={kind} accessibilityRole="radio" accessibilityState={{checked: (form.kind || 'EVENT') === kind, disabled: busy}}
              disabled={busy} onPress={() => set('kind', kind)} style={[styles.choice, (form.kind || 'EVENT') === kind && styles.selected]}>
              <Text style={styles.value}>{kind}</Text>
            </Pressable>)}</View>
          {input('Start date (YYYY-MM-DD)', 'startsOn', 10, false, 'YYYY-MM-DD')}
          {input('End date (YYYY-MM-DD)', 'endsOn', 10, false, 'YYYY-MM-DD')}
          {input('Event details', 'details', 500, true)}
          <Button label="Publish event" disabled={busy} onPress={() => {
            if (!required(['schoolId', 'title', 'startsOn', 'endsOn', 'details']) || !dateRange(form.startsOn, form.endsOn)) return;
            void action('/calendar', 'POST', {schoolId: form.schoolId, title: form.title.trim(), kind: form.kind || 'EVENT',
              startsOn: form.startsOn, endsOn: form.endsOn, details: form.details.trim()});
          }}/>
        </View> : null}
        {data.calendar.length ? data.calendar.map(row => <Record key={value(row, 'id')} title={value(row, 'title')}
          lines={[`${value(row, 'school_name')} · ${value(row, 'kind')} · ${value(row, 'starts_on')} – ${value(row, 'ends_on')}`,
            value(row, 'details'), row.cancelled_at ? 'Cancelled' : '']}>
          {admin && !row.cancelled_at ? <Button label="Cancel event" secondary disabled={busy}
            onPress={() => confirm('Cancel this school event?', () => void action('/calendar/' + value(row, 'id') + '/cancel', 'POST', {}))}/> : null}
        </Record>) : <Text style={styles.note}>No upcoming school events.</Text>}
      </> : null}
      {tab === 'leave' ? <>
        <Text accessibilityRole="header" style={styles.heading}>Student leave requests</Text>
        {family ? <View style={styles.panel}>
          {pick('Student', rows, 'studentId')}
          {input('Start date (YYYY-MM-DD)', 'startsOn', 10, false, 'YYYY-MM-DD')}
          {input('End date (YYYY-MM-DD)', 'endsOn', 10, false, 'YYYY-MM-DD')}
          {input('Reason (avoid sensitive medical details)', 'reason', 500, true)}
          <Button label="Request leave" disabled={busy} onPress={() => {
            if (!required(['studentId', 'startsOn', 'endsOn', 'reason']) || !dateRange(form.startsOn, form.endsOn)) return;
            void action('/leaves', 'POST', {studentId: form.studentId, startsOn: form.startsOn, endsOn: form.endsOn, reason: form.reason.trim()});
          }}/>
        </View> : null}
        <Text style={styles.note}>Leave approval does not automatically change attendance.</Text>
        {(data.leaves ?? []).length ? data.leaves!.map(row => <Record key={value(row, 'id')} title={value(row, 'student_name')}
          lines={[`${value(row, 'starts_on')} – ${value(row, 'ends_on')} · ${value(row, 'status')}`, value(row, 'reason'),
            row.decision_reason ? 'Decision: ' + value(row, 'decision_reason') : '']}>
          {admin && ['PENDING', 'APPROVED'].includes(value(row, 'status')) ? <View style={styles.inline}>
            {(value(row, 'status') === 'PENDING' ? ['APPROVED', 'REJECTED', 'CANCELLED'] : ['CANCELLED']).map(status =>
              <Button key={status} label={status === 'APPROVED' ? 'Approve' : status === 'REJECTED' ? 'Reject' : 'Cancel'}
                secondary disabled={busy} onPress={() => {setDecision({id: value(row, 'id'), status}); setError('');}}/>)}
          </View> : null}
          {family && value(row, 'status') === 'PENDING' ? <Button label="Withdraw leave request" secondary disabled={busy}
            onPress={() => confirm('Withdraw this leave request?', () => void action('/leaves/' + value(row, 'id') + '/cancel', 'POST', {}))}/> : null}
          {decision?.id === value(row, 'id') ? <View style={styles.panel}>
            <Text style={styles.label}>Reason for {decision.status.toLowerCase()}</Text>
            {input('Decision reason', 'decisionReason', 500, true)}
            <Button label={`Confirm ${decision.status.toLowerCase()}`} disabled={busy} onPress={() => {
              if (!required(['decisionReason'])) return;
              confirm(`Submit ${decision.status.toLowerCase()} decision?`, () => void action('/leaves/' + decision.id + '/decision', 'PUT',
                {status: decision.status, reason: form.decisionReason.trim()}));
            }}/>
          </View> : null}
        </Record>) : <Text style={styles.note}>No leave requests.</Text>}
      </> : null}
      {tab === 'meetings' ? <>
        <Text accessibilityRole="header" style={styles.heading}>Parent-teacher meeting appointments</Text>
        {teacher ? <View style={styles.panel}>
          <Text style={styles.subheading}>Offer a meeting slot</Text>
          <Text style={styles.note}>All appointment times are India time (IST).</Text>
          {pick('Assigned class', data.classes ?? [], 'classId')}
          {input('Starts at (IST)', 'startsAt', 16, false, 'YYYY-MM-DDTHH:mm')}
          {input('Ends at (IST)', 'endsAt', 16, false, 'YYYY-MM-DDTHH:mm')}
          {input('Meeting location', 'location')}
          <Button label="Publish slot" disabled={busy} onPress={() => {
            if (!required(['classId', 'startsAt', 'endsAt', 'location'])) return;
            const start = new Date(form.startsAt), end = new Date(form.endsAt);
            if (!validDateTime(form.startsAt) || !validDateTime(form.endsAt) || start >= end) {setError('Enter valid meeting times, with the end after the start.'); return;}
            void action('/slots', 'POST', {classId: form.classId, startsAt: form.startsAt + ':00+05:30',
              endsAt: form.endsAt + ':00+05:30', location: form.location.trim()});
          }}/>
        </View> : null}
        {parent ? <View style={styles.panel}>
          {pick('Student', rows, 'studentId')}
          {pick('Available appointment', (data.slots ?? []).filter(slot => !slot.booked && !slot.cancelled_at &&
            rows.some(student => student.id === form.studentId && student.class_id === slot.class_id)), 'slotId',
          slot => `${value(slot, 'class_name')} · ${stamp(slot.starts_at)}`)}
          <Button label="Book appointment" disabled={busy} onPress={() => {
            if (required(['studentId', 'slotId'])) void action('/bookings', 'POST', {studentId: form.studentId, slotId: form.slotId});
          }}/>
        </View> : null}
        {(data.slots ?? []).length ? data.slots!.map(row => <Record key={value(row, 'id')}
          title={`${value(row, 'class_name')} · ${stamp(row.starts_at)}`}
          lines={[`${stamp(row.ends_at)} · ${value(row, 'location')}`, row.cancelled_at ? 'Cancelled' : row.booked ? 'Booked' : 'Available']}>
          {(admin || teacher) && !row.cancelled_at ? <Button label="Cancel slot" secondary disabled={busy}
            onPress={() => confirm('Cancel this meeting slot?', () => void action('/slots/' + value(row, 'id') + '/cancel', 'POST', {}))}/> : null}
        </Record>) : <Text style={styles.note}>No meeting slots.</Text>}
        <Text accessibilityRole="header" style={styles.heading}>Bookings</Text>
        {(data.bookings ?? []).length ? data.bookings!.map(row => <Record key={value(row, 'id')} title={value(row, 'student_name')}
          lines={[`${stamp(row.starts_at)} · ${value(row, 'location')}`, row.cancelled_at ? 'Cancelled' : 'Booked']}>
          {parent && !row.cancelled_at ? <Button label="Cancel booking" secondary disabled={busy}
            onPress={() => confirm('Cancel this meeting booking?', () => void action('/bookings/' + value(row, 'id') + '/cancel', 'POST', {}))}/> : null}
        </Record>) : <Text style={styles.note}>No bookings.</Text>}
      </> : null}
      {tab === 'profile' ? <>
        <Text accessibilityRole="header" style={styles.heading}>Student overview</Text>
        {pick('Student', rows, 'studentId')}
        <Button label="View student profile" disabled={busy || !form.studentId} onPress={() => {
          if (!form.studentId) {setError('Select a student.'); return;}
          setProfile(null);
          void action('/students/' + form.studentId + '/profile', 'GET', undefined, true);
        }}/>
        {profile ? <View style={styles.panel}>
          <Record title={value(profile.student as Row, 'name')} lines={[
            `${value(profile.student as Row, 'school_name')} · ${value(profile.student as Row, 'class_name')} · ${value(profile.student as Row, 'academic_year')}`,
            'Admission number: ' + value(profile.student as Row, 'admission_no'),
          ]}/>
          {([
            ['Attendance totals', 'attendance', ['status', 'total']],
            ['Fee history (latest 100)', 'fees', ['reference', 'amount', 'paid', 'due_date']],
            ['Published results (up to 100)', 'results', ['name', 'earned', 'max_marks']],
          ] as [string, string, string[]][]).map(([title, key, columns]) => {
            const records = Array.isArray(profile[key]) ? profile[key] as Row[] : [];
            return <View key={key}>
              <Text accessibilityRole="header" style={styles.subheading}>{title}</Text>
              {!records.length ? <Text style={styles.note}>No records yet.</Text> : records.map((record, index) =>
                <View key={String(record.id ?? index)} style={styles.record}>
                  {columns.map(column => <Text key={column} style={styles.value}>{column.replace(/_/g, ' ')}: {display(column, record[column])}</Text>)}
                </View>)}
            </View>;
          })}
        </View> : null}
      </> : null}
    </>}
  </View>;
}

export function MobileCommunityTools(props: Props) {
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.container}>
    {props.page === 'front-office'
      ? <FrontOffice key={`${props.tenant}:${props.page}`} base={props.base} token={props.token} tenant={props.tenant}/>
      : <Engagement key={`${props.tenant}:${props.page}`} base={props.base} token={props.token} tenant={props.tenant} role={props.role}/>}
  </ScrollView>;
}

const styles = {
  container: {padding: 12},
  card: {backgroundColor: 'white', borderRadius: 14, padding: 16, marginVertical: 8, borderWidth: 1, borderColor: '#dde4ee'},
  title: {fontSize: 19, fontWeight: '700' as const, color: '#18253a', marginBottom: 8},
  heading: {fontSize: 16, fontWeight: '700' as const, color: '#18253a', marginTop: 16, marginBottom: 6},
  subheading: {fontSize: 15, fontWeight: '700' as const, color: '#18253a', marginBottom: 6},
  note: {fontSize: 12, color: '#52647a', marginVertical: 6},
  label: {fontSize: 12, fontWeight: '600' as const, color: '#52647a', marginBottom: 4},
  field: {marginVertical: 5},
  input: {borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, color: '#18253a', minHeight: 42},
  multiline: {minHeight: 80},
  button: {backgroundColor: '#3155a6', padding: 11, borderRadius: 9, marginVertical: 4, alignItems: 'center' as const},
  buttonText: {color: 'white', fontWeight: '600' as const},
  secondary: {backgroundColor: 'white', borderWidth: 1, borderColor: '#cdd5e0'},
  secondaryText: {color: '#263850', fontWeight: '600' as const},
  disabled: {opacity: 0.45},
  tabs: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, marginVertical: 8},
  tab: {padding: 9, marginRight: 6, marginBottom: 6, borderWidth: 1, borderColor: '#cdd5e0', borderRadius: 8},
  tabActive: {backgroundColor: '#3155a6', borderColor: '#3155a6'},
  tabTextActive: {color: 'white'},
  choice: {padding: 10, borderWidth: 1, borderColor: '#cdd5e0', borderRadius: 8, marginVertical: 3},
  selected: {backgroundColor: '#eef3ff', borderColor: '#3155a6'},
  value: {color: '#18253a', fontSize: 13, lineHeight: 19},
  inline: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const},
  panel: {backgroundColor: '#f8faff', borderRadius: 10, padding: 12, marginVertical: 8, borderWidth: 1, borderColor: '#e5eaf0'},
  record: {borderTopWidth: 1, borderTopColor: '#e5eaf0', paddingVertical: 10, marginTop: 6},
  recordTitle: {fontSize: 15, fontWeight: '700' as const, color: '#18253a', marginBottom: 3},
  error: {color: '#812519', backgroundColor: '#ffe9e7', padding: 10, borderRadius: 8, marginTop: 8},
  success: {color: '#17603a', backgroundColor: '#e5f6ec', padding: 10, borderRadius: 8, marginTop: 8},
};
