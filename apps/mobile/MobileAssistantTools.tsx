import React, {useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {ApiHttpError, request, rupees, tenantPath, type Row} from '../../packages/shared/api';
import {attendancePercent} from '../../packages/shared/view';

type WorkspaceProps = {base: string; token: string; tenant: string; role: string; nav: string[]; onNavigate: (page: string) => void};
type Capabilities = {enabled: boolean; topics: string[]; provider: string};
type AssistantReply = {answer: string; sources: string[]; provider: string};
type ChatTurn = {question: string; answer: AssistantReply};
type Message = {id: number; author: 'You' | 'Assistant'; text: string; page?: string; label?: string};

const aiTopics: Record<string, string> = {
  overview: 'Operations report',
  attendance: 'Attendance',
  billing: 'Fee collection',
  homework: 'Homework workflow',
  calendar: 'Calendar and family services',
  privacy: 'Privacy requests',
};
const examples = ['School overview', 'Attendance today', 'Fee collection', 'How do I open monthly billing?'];
const guidance = [
  {pattern: /\b(audit|activity log)\b/, page: 'audit', label: 'Audit', text: 'Use Audit to filter your organization’s change history.'},
  {pattern: /\b(calendar|holidays?|leave|meetings?)\b/, page: 'school-engagement', label: 'School calendar & family services', text: 'Open family services for the school calendar, leave requests, and parent-teacher meetings.'},
  {pattern: /\b(admissions?|inquiries|visitors?)\b/, page: 'front-office', label: 'Front office & admissions CRM', text: 'Open the front office for admissions inquiries and visitor records.'},
  {pattern: /\b(monthly (fee )?billing|monthly fees?|fee batch)\b/, page: 'fee-billing', label: 'Monthly fee billing', text: 'Open Monthly fee billing to preview a batch before you generate invoices.'},
  {pattern: /\b(themes?|branding|colors?|appearance)\b/, page: 'school-branding', label: 'School appearance', text: 'Open School appearance to choose a palette and update branding.'},
  {pattern: /\b(attendance)\b/, page: 'attendance', label: 'Attendance', text: 'Open Attendance to review or record daily marks.'},
  {pattern: /\b(fees?|invoices?|payments?)\b/, page: 'invoices', label: 'Invoices', text: 'Open Invoices to review student fee balances.'},
  {pattern: /\b(enrollment|students?|directory)\b/, page: 'students', label: 'Students', text: 'Open Students to find and manage enrollment records.'},
];
const help = 'I can answer questions about enrollment, today’s attendance, fee totals, or where to find a workflow. I cannot look up individual records or change data.';
const greeting: Message = {id: 0, author: 'Assistant', text: 'Ask about organization dashboard totals or where to find a school workflow.'};
const countFormat = new Intl.NumberFormat('en-IN');

function ActionButton({label, onPress, disabled = false, secondary = false}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondary, disabled && styles.disabled]}>
    <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
  </Pressable>;
}

function number(row: Row, key: string): number {
  const value = row[key];
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new Error('Invalid dashboard total.');
  return value;
}

function snapshot(row: Row, topic: string): string {
  const lines: string[] = [];
  if (topic === 'overview' || topic === 'enrollment') {
    lines.push(`Enrollment: ${countFormat.format(number(row, 'students'))} students, ${countFormat.format(number(row, 'staff'))} staff, ${countFormat.format(number(row, 'schools'))} schools, ${countFormat.format(number(row, 'classes'))} classes.`);
  }
  if (topic === 'overview' || topic === 'attendance') {
    const present = number(row, 'present_today');
    const marked = number(row, 'marked_today');
    if (present > marked) throw new Error('Invalid attendance totals.');
    const rate = attendancePercent(present, marked);
    lines.push(rate === null ? 'Attendance today (IST): No attendance has been marked yet.' : `Attendance today (IST): ${countFormat.format(present)} of ${countFormat.format(marked)} marked present (${rate}%).`);
  }
  if (topic === 'overview' || topic === 'fees') {
    lines.push(`Fee collection: ${rupees(number(row, 'collected_minor'))} collected and ${rupees(number(row, 'outstanding_minor'))} outstanding, based on recorded invoice balances.`);
  }
  if (!lines.length) throw new Error('Unsupported dashboard topic.');
  return lines.join('\n\n');
}

function matchMetric(question: string): 'overview' | 'attendance' | 'fees' | 'enrollment' | undefined {
  if (/\b(overview|dashboard|summary|snapshot|operations brief)\b/.test(question)) return 'overview';
  if (/\b(attendance|present today)\b/.test(question)) return 'attendance';
  if (/\b(fee collection|outstanding fees?|fees?|collections?|invoice balances?)\b/.test(question)) return 'fees';
  if (/\b(enrollment|enrolment|student count|active students|staff count|class count|number of (students|staff|classes|schools)|how many (active )?(students|staff|classes|schools))\b/.test(question)) return 'enrollment';
}

function AiAssistant({base, token, tenant, admin}: {base: string; token: string; tenant: string; admin: boolean}) {
  const [capabilities, setCapabilities] = useState<Capabilities>();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [usage, setUsage] = useState<Row[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const conversation = useRef(Crypto.randomUUID());
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    request<Capabilities>(base, token, tenantPath(tenant, 'ai/capabilities'), 'GET', undefined, controller.signal)
      .then(result => {if (!controller.signal.aborted) setCapabilities(result)})
      .catch(() => {if (!controller.signal.aborted) setError('AI availability could not be checked.')});
    return () => {controller.abort(); pending.current?.abort()};
  }, [base, token, tenant]);

  async function ask(topic?: string, followUp?: string) {
    if (pending.current || !capabilities?.enabled) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      const reply = await request<AssistantReply>(base, token, tenantPath(tenant, 'ai/chat'), 'POST', {
        conversation: conversation.current,
        topic: topic ?? null,
        followUp: followUp ?? null,
      }, controller.signal);
      if (!controller.signal.aborted) setTurns(current => [...current.slice(-9), {
        question: topic ? aiTopics[topic] ?? topic : followUp === 'explain' ? 'Explain more simply' : 'Suggest next steps',
        answer: reply,
      }]);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'AI request failed.');
    } finally {
      if (pending.current === controller) pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function clearChat() {
    if (busy) return;
    const previous = conversation.current;
    conversation.current = Crypto.randomUUID();
    setTurns([]);
    setError('');
    try {
      await request(base, token, tenantPath(tenant, 'ai/clear'), 'POST', {conversation: previous});
    } catch {
      setError('Local chat cleared; server topic memory expires automatically.');
    }
  }

  async function loadUsage() {
    setError('');
    try {
      setUsage(await request<Row[]>(base, token, tenantPath(tenant, 'ai/usage')));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'AI usage is unavailable.');
    }
  }

  return <View style={styles.card}>
    <Text style={styles.title}>AI assistant</Text>
    <Text style={styles.note}>AI suggestions can be inaccurate. Only approved topics are sent; no individual student records are retrieved.</Text>
    {capabilities?.enabled ? <>
      <Text style={styles.note}>Provider: {capabilities.provider}</Text>
      {capabilities.topics.map(topic => <ActionButton key={topic} label={aiTopics[topic] ?? topic} disabled={busy} onPress={() => void ask(topic)}/>)}
      <ScrollView style={styles.chat} nestedScrollEnabled>
        {turns.map((turn, index) => <View key={index} style={styles.chatTurn}>
          <Text style={styles.chatQuestion}>You: {turn.question}</Text>
          <Text style={styles.chatAnswer}>{turn.answer.answer}</Text>
          <Text style={styles.note}>Context: {turn.answer.sources.join(', ')} · {turn.answer.provider}</Text>
        </View>)}
        {busy ? <Text style={styles.note}>Generating…</Text> : null}
      </ScrollView>
      <ActionButton label="Explain more simply" secondary disabled={busy || !turns.length} onPress={() => void ask(undefined, 'explain')}/>
      <ActionButton label="Suggest next steps" secondary disabled={busy || !turns.length} onPress={() => void ask(undefined, 'next_steps')}/>
      <ActionButton label="Clear AI chat" secondary disabled={busy} onPress={() => void clearChat()}/>
      {admin ? <ActionButton label="View today's AI usage (UTC)" secondary onPress={() => void loadUsage()}/> : null}
      {usage ? <Text selectable style={styles.mono}>{JSON.stringify(usage, null, 2)}</Text> : null}
    </> : capabilities ? <Text style={styles.note}>AI is not enabled for this organization. Contact your administrator.</Text> : <Text style={styles.note}>Checking AI availability…</Text>}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </View>;
}

function OperationsAssistant({base, token, tenant, org, nav, onNavigate}: WorkspaceProps & {org: string}) {
  const [messages, setMessages] = useState<Message[]>([greeting]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function add(author: Message['author'], text: string, page?: string, label?: string) {
    sequence.current += 1;
    setMessages(current => [...current.slice(-15), {id: sequence.current, author, text, page, label}]);
  }

  async function ask(input: string) {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 240 || pending.current) return;
    add('You', trimmed);
    setQuestion('');
    const query = trimmed.toLowerCase();
    const navigation = /^(where|how (do|can|to)|open|take me)\b|\b(audit|calendar|branding|appearance|monthly billing|admissions|visitors)\b/.test(query)
      ? guidance.find(item => item.pattern.test(query) && nav.includes(item.page))
      : undefined;
    if (navigation) {
      add('Assistant', navigation.text, navigation.page, navigation.label);
      return;
    }
    if (/\b(yesterday|last week|last month|tomorrow|individual|specific student|student names?|phone|email|address|password)\b/.test(query)) {
      add('Assistant', help);
      return;
    }
    const metric = matchMetric(query);
    if (!metric) {
      add('Assistant', help);
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const row = await request<Row>(base, token, tenantPath(tenant, 'dashboard'), 'GET', undefined, controller.signal);
      if (!controller.signal.aborted) add('Assistant', `${snapshot(row, metric)}\n\nSource: EduSphere dashboard · ${org}`);
    } catch (reason) {
      if (!controller.signal.aborted) {
        add('Assistant', reason instanceof ApiHttpError && [401, 403].includes(reason.status)
          ? 'Dashboard access was denied. Check your administrator access.'
          : 'Dashboard figures are unavailable right now. Try again or open Dashboard.');
      }
    } finally {
      if (pending.current === controller) pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <View style={styles.card}>
    <Text style={styles.title}>Operations assistant</Text>
    <Text style={styles.note}>Dashboard totals and workflow guidance for {org}. Individual records are never looked up or changed.</Text>
    <ScrollView style={styles.chat} nestedScrollEnabled>
      {messages.map(message => <View key={message.id} style={styles.chatTurn}>
        <Text style={styles.chatQuestion}>{message.author}</Text>
        <Text style={styles.chatAnswer}>{message.text}</Text>
        {message.page && nav.includes(message.page) ? <ActionButton label={`Open ${message.label}`} secondary onPress={() => onNavigate(message.page!)}/> : null}
      </View>)}
      {busy ? <Text style={styles.note}>Reading dashboard totals…</Text> : null}
    </ScrollView>
    {examples.map(example => <ActionButton key={example} label={example} secondary disabled={busy} onPress={() => void ask(example)}/>)}
    <TextInput accessibilityLabel="Ask a question" maxLength={240} placeholder="For example: How many active students?" value={question} onChangeText={setQuestion} style={styles.input}/>
    <ActionButton label="Send question" disabled={busy || !question.trim()} onPress={() => void ask(question)}/>
    <ActionButton label="Clear chat" secondary onPress={() => {pending.current?.abort(); pending.current = null; setBusy(false); setMessages([greeting]); setQuestion('')}}/>
  </View>;
}

export function MobileAssistantTools({page, base, token, tenant, role, nav, onNavigate}: WorkspaceProps & {page: 'ai-assistant' | 'operations-assistant'}) {
  if (page === 'ai-assistant') return <AiAssistant key={tenant} base={base} token={token} tenant={tenant} admin={role === 'ADMIN'}/>;
  if (page === 'operations-assistant') return <OperationsAssistant key={tenant} base={base} token={token} tenant={tenant} role={role} nav={nav} onNavigate={onNavigate} org="your school"/>;
  return null;
}

const styles = {
  card: {backgroundColor: 'white', borderRadius: 14, padding: 16, marginVertical: 8, borderWidth: 1, borderColor: '#dde4ee'},
  title: {fontSize: 19, fontWeight: '700' as const, color: '#18253a', marginBottom: 8},
  note: {fontSize: 12, color: '#52647a', marginVertical: 6},
  button: {backgroundColor: '#3155a6', padding: 11, borderRadius: 9, marginVertical: 4, alignItems: 'center' as const},
  buttonText: {color: 'white', fontWeight: '600' as const},
  secondary: {backgroundColor: 'white', borderWidth: 1, borderColor: '#cdd5e0'},
  secondaryText: {color: '#263850'},
  disabled: {opacity: 0.5},
  chat: {maxHeight: 280, marginVertical: 8},
  chatTurn: {paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#e5eaf0'},
  chatQuestion: {fontWeight: '700' as const, color: '#3155a6', marginBottom: 4},
  chatAnswer: {color: '#18253a', lineHeight: 20},
  mono: {fontFamily: 'monospace', color: '#18253a', marginVertical: 8},
  error: {color: '#812519', backgroundColor: '#ffe9e7', padding: 10, borderRadius: 8, marginTop: 8},
  input: {borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, color: '#18253a', minHeight: 42, marginVertical: 6},
};
