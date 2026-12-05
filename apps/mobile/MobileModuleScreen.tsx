import React, {useMemo, useState} from 'react';
import {Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {display, type Row} from '../../packages/shared/api';
import {filterRows} from '../../packages/shared/view';
import {mobileForms, moduleLabel, referenceResources, type FormSpec} from './mobileModules';

type Props = {
  page: string;
  data: unknown;
  busy: boolean;
  references: Record<string, Row[]>;
  onSave: (values: Row) => void;
  onRefresh: () => void;
  showData?: boolean;
  showForm?: boolean;
};

type Choice = {value: string; label: string};

const dates = new Set(['dueDate', 'day', 'issuedOn', 'dueOn', 'returnedOn', 'startedOn', 'endedOn', 'periodStart', 'startsOn', 'endsOn']);
const numbers = new Set(['amount', 'delta', 'maxMarks', 'earned', 'capacity', 'grossMinor', 'deductionsMinor', 'period', 'sequenceNo', 'version', 'monthlyMinor', 'studentLimit']);

function nice(value: string): string {
  return value.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
}

function optionValue(field: string, row: Row): string {
  return String(field === 'teacherSubject' ? row.subject : row.id ?? '');
}

function optionLabel(row: Row): string {
  const label = row.name ?? row.title ?? row.reference ?? row.sku ?? row.subject ?? row.id;
  const id = row.id;
  return `${String(label ?? 'Record')}${id && label !== id ? ` · ${String(id).slice(0, 8)}` : ''}`;
}

function choicesFor(field: string, page: string, references: Record<string, Row[]>): Choice[] {
  if (references[field]?.length) return references[field].map(row => ({value: optionValue(field, row), label: optionLabel(row)}));
  if (field === 'importKind') return [{value: 'STUDENT', label: 'Student'}, {value: 'STAFF', label: 'Staff'}];
  if (field === 'weekday') return ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((label, index) => ({value: String(index + 1), label}));
  if (field === 'kind') return ['ACCESS', 'CORRECTION', 'ERASURE', 'GRIEVANCE'].map(value => ({value, label: value}));
  if (field === 'role') return ['TEACHER', 'PARENT', 'STUDENT'].map(value => ({value, label: value}));
  if (field === 'status' && page === 'privacy-status') return ['IN_REVIEW', 'RESOLVED'].map(value => ({value, label: value}));
  if (field === 'status' && ['attendance', 'attendance-corrections', 'period-attendance'].includes(page)) return ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'].map(value => ({value, label: value}));
  if (field === 'basis') return ['CONSENT', 'OTHER_DOCUMENTED_BASIS'].map(value => ({value, label: value.replace(/_/g, ' ')}));
  if (field === 'active' || field === 'guardianVerified') return [{value: 'true', label: 'Yes'}, {value: 'false', label: 'No'}];
  if (field === 'status' && page === 'platform-status') return ['ACTIVE', 'SUSPENDED'].map(value => ({value, label: value}));
  return [];
}

function ChoiceField({label, value, options, onChange, disabled}: {
  label: string;
  value: string;
  options: Choice[];
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const filtered = options.filter(option => option.label.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <Text style={styles.fieldLabel}>{label}</Text>
    <Pressable accessibilityRole="button" disabled={disabled} onPress={() => setOpen(true)} style={styles.select}>
      <Text style={styles.selectValue}>{options.find(option => option.value === value)?.label ?? (value || `Choose ${label.toLowerCase()}`)}</Text>
      <Text style={styles.selectArrow}>⌄</Text>
    </Pressable>
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>{label}</Text>
          {options.length > 8 ? <TextInput autoFocus accessibilityLabel={`Search ${label}`} placeholder="Search choices" value={query} onChangeText={setQuery} style={styles.input}/> : null}
          <ScrollView keyboardShouldPersistTaps="handled">
            {filtered.map(option => <Pressable key={option.value} onPress={() => {onChange(option.value); setQuery(''); setOpen(false)}} style={styles.choice}>
              <Text style={styles.choiceText}>{option.label}</Text>
            </Pressable>)}
            {!filtered.length ? <Text style={styles.help}>No matching choices.</Text> : null}
          </ScrollView>
          <Pressable onPress={() => {setQuery(''); setOpen(false)}} style={styles.secondaryButton}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
        </View>
      </View>
    </Modal>
  </>;
}

function Field({field, page, value, references, onChange, disabled}: {
  field: string;
  page: string;
  value: string;
  references: Record<string, Row[]>;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const options = choicesFor(field, page, references);
  const reference = referenceResources[field];
  const optionalStaffClass = field === 'classId' && page.startsWith('import-');
  const multiline = ['body', 'details', 'reason', 'evidenceReference', 'rows', 'feedback', 'instructions'].includes(field);
  const date = dates.has(field);
  const number = numbers.has(field);
  const label = `${nice(field)}${field === 'amount' ? ' (rupees)' : ['grossMinor', 'deductionsMinor', 'monthlyMinor'].includes(field) ? ' (paise)' : ''}`;
  if (options.length) {
    return <ChoiceField label={label} value={value} options={options} disabled={disabled} onChange={onChange}/>;
  }
  const placeholder = reference ? `Enter ${nice(field).toLowerCase()} ID` : date ? 'YYYY-MM-DD' : field === 'rows' ? 'Code<TAB>Full name (one row per line)' : undefined;
  return <View>
    <Text style={styles.fieldLabel}>{label}{optionalStaffClass ? ' (optional for staff imports)' : ''}</Text>
    <TextInput
      accessibilityLabel={label}
      editable={!disabled}
      keyboardType={number ? 'decimal-pad' : 'default'}
      multiline={multiline}
      numberOfLines={multiline ? 4 : 1}
      maxLength={field === 'rows' ? 50000 : field === 'body' || field === 'feedback' ? 4000 : undefined}
      placeholder={placeholder}
      value={value}
      onChangeText={onChange}
      style={[styles.input, multiline && styles.multiline, disabled && styles.disabled]}
    />
  </View>;
}

function Form({page, references, busy, onSave}: {
  page: string;
  references: Record<string, Row[]>;
  busy: boolean;
  onSave: (values: Row) => void;
}) {
  const spec = mobileForms[page];
  const [values, setValues] = useState<Record<string, string>>({});
  if (!spec) return null;
  const required = (field: string) => !(field === 'classId' && page.startsWith('import-') && values.importKind === 'STAFF');
  return <View style={styles.card}>
    <Text style={styles.heading}>{page === 'publish' ? 'Publish exam' : 'Add or update record'}</Text>
    {spec.fields.map(field => <View key={field} style={styles.field}>
      <Field
        field={field}
        page={page}
        references={references}
        value={values[field] ?? ''}
        disabled={busy}
        onChange={value => setValues(current => ({...current, [field]: value}))}
      />
      {required(field) && !values[field]?.trim() ? <Text style={styles.help}>Required</Text> : null}
    </View>)}
    {page === 'import-preview' || page === 'import-commit' ? <Text style={styles.help}>Paste tab-separated codes and names without a header (maximum 500 rows). Preview the import before committing; use the returned digest with the same reference and content.</Text> : null}
    {page === 'student-transitions' ? <Text style={styles.help}>Moves active students within one school. Preview and confirm any consequential class change before committing.</Text> : null}
    {page === 'offline-refunds' ? <Text style={styles.help}>Record only a refund already completed outside EduSphere; this does not transfer money.</Text> : null}
    <Pressable
      accessibilityRole="button"
      disabled={busy || spec.fields.some(field => required(field) && !values[field]?.trim())}
      onPress={() => {if(page==='import-preview')onSave(values);else Alert.alert('Confirm record','Review the entered values before saving. Check existing records before retrying a failed request.',[{text:'Cancel',style:'cancel'},{text:'Save',onPress:()=>onSave(values)}]);}}
      style={[styles.button, (busy || spec.fields.some(field => required(field) && !values[field]?.trim())) && styles.disabled]}
    >
      <Text style={styles.buttonText}>{busy ? 'Saving…' : page === 'import-preview' ? 'Preview import' : page === 'import-commit' ? 'Commit import' : 'Save record'}</Text>
    </Pressable>
  </View>;
}

function RecordList({rows, busy}: {rows: Row[]; busy: boolean}) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => filterRows(rows, query, '', false), [rows, query]);
  return <View style={styles.card}>
    <Text style={styles.heading}>Records <Text style={styles.count}>({filtered.length})</Text></Text>
    <TextInput accessibilityLabel="Search records" placeholder="Search loaded records" value={query} onChangeText={setQuery} style={styles.input}/>
    {!filtered.length ? <Text style={styles.help}>{rows.length ? 'No matching records.' : 'No records found.'}</Text> : filtered.slice(0, 200).map((row, index) =>
      <View key={String(row.id ?? index)} style={styles.record}>
        {Object.entries(row).map(([field, value]) => <View key={field} style={styles.recordField}>
          <Text style={styles.recordLabel}>{nice(field)}</Text>
          <Text selectable style={styles.recordValue}>{display(field, value)}</Text>
        </View>)}
      </View>
    )}
    {filtered.length > 200 ? <Text style={styles.help}>Showing the first 200 loaded records.</Text> : null}
    {busy ? <Text style={styles.help}>Updating…</Text> : null}
  </View>;
}

function Summary({data}: {data: unknown}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  return <View style={styles.card}>
    <Text style={styles.heading}>Overview</Text>
    {Object.entries(data as Row).map(([key, value]) => Array.isArray(value)
      ? <View key={key} style={styles.summaryGroup}>
          <Text style={styles.subheading}>{nice(key)} ({value.length})</Text>
          {value.slice(0, 50).map((row, index) => <View key={String((row as Row)?.id ?? index)} style={styles.record}>
            {row && typeof row === 'object' && !Array.isArray(row)
              ? Object.entries(row as Row).map(([field, item]) => <Text key={field} style={styles.recordValue}><Text style={styles.recordLabel}>{nice(field)}: </Text>{display(field, item)}</Text>)
              : <Text style={styles.recordValue}>{display(key, row)}</Text>}
          </View>)}
        </View>
      : <View key={key} style={styles.summaryValue}>
          <Text style={styles.recordLabel}>{nice(key)}</Text>
          <Text selectable style={styles.recordValue}>{display(key, value)}</Text>
        </View>
    )}
  </View>;
}

export function MobileModuleScreen({page, data, busy, references, onSave, onRefresh, showData = true, showForm = true}: Props) {
  const rows = Array.isArray(data) ? data as Row[] : null;
  const spec = mobileForms[page];
  const noData = data === null || data === undefined;
  return <View>
    <View style={styles.moduleHeader}>
      <Text style={styles.title}>{moduleLabel(page)}</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onRefresh} style={styles.refresh}>
        <Text style={styles.refreshText}>Refresh</Text>
      </Pressable>
    </View>
    {showForm && spec ? <Form key={page} page={page} references={references} busy={busy} onSave={onSave}/> : null}
    {showData && rows ? <RecordList rows={rows} busy={busy}/> : null}
    {showData && !rows && !noData ? <Summary data={data}/> : null}
    {showData && noData && !spec ? <Text style={styles.help}>Loading {moduleLabel(page).toLowerCase()}…</Text> : null}
    {showData && noData && spec ? <Text style={styles.help}>No records loaded yet. Use the form above to add or update information.</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  moduleHeader: {flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 8, marginBottom: 8},
  title: {fontSize: 22, fontWeight: '700' as const, color: '#18253a', flex: 1},
  refresh: {paddingVertical: 9, paddingHorizontal: 13, borderRadius: 9, borderWidth: 1, borderColor: '#cdd5e0'},
  refreshText: {fontWeight: '600' as const, color: '#3155a6'},
  card: {backgroundColor: 'white', borderRadius: 14, padding: 16, marginVertical: 8, borderWidth: 1, borderColor: '#dde4ee'},
  heading: {fontSize: 18, fontWeight: '600', color: '#18253a', marginBottom: 10},
  subheading: {fontSize: 15, fontWeight: '600', marginVertical: 8, color: '#18253a'},
  count: {fontSize: 14, color: '#52647a', fontWeight: '400' as const},
  field: {marginBottom: 10},
  fieldLabel: {fontSize: 13, fontWeight: '600' as const, color: '#35465e', marginBottom: 5},
  input: {borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, color: '#18253a', backgroundColor: 'white', minHeight: 42},
  multiline: {minHeight: 92, textAlignVertical: 'top' as const},
  select: {minHeight: 42, borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, backgroundColor: 'white'},
  selectValue: {color: '#18253a', flex: 1},
  selectArrow: {color: '#3155a6', fontSize: 18, paddingLeft: 8},
  button: {backgroundColor: '#3155a6', padding: 12, borderRadius: 9, alignItems: 'center' as const, marginTop: 6},
  buttonText: {color: 'white', fontWeight: '700' as const},
  secondaryButton: {padding: 12, alignItems: 'center' as const, marginTop: 8},
  secondaryText: {color: '#3155a6', fontWeight: '600' as const},
  disabled: {opacity: 0.5},
  help: {fontSize: 12, color: '#52647a', marginTop: 5},
  record: {borderTopWidth: 1, borderTopColor: '#e5eaf0', paddingVertical: 10, gap: 5},
  recordField: {paddingVertical: 2},
  recordLabel: {color: '#52647a', fontSize: 11, fontWeight: '600' as const},
  recordValue: {color: '#18253a', fontSize: 14, marginTop: 2, flexShrink: 1},
  summaryValue: {paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#e5eaf0'},
  summaryGroup: {paddingTop: 4},
  modalBackdrop: {flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end'},
  modal: {maxHeight: '80%' as const, backgroundColor: 'white', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18},
  modalTitle: {fontSize: 18, fontWeight: '700' as const, marginBottom: 12, color: '#18253a'},
  choice: {paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#e5eaf0'},
  choiceText: {fontSize: 15, color: '#18253a'},
});
