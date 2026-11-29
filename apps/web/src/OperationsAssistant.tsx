import React,{useEffect,useRef,useState} from 'react';
import {ApiHttpError,request,rupees,tenantPath,type Row} from '../../../packages/shared/api';
import {attendancePercent} from '../../../packages/shared/view';

const examples=['School overview','Attendance today','Fee collection','How do I open monthly billing?'];
const guidance=[
 {pattern:/\b(audit|activity log)\b/,page:'audit',label:'Audit',text:'Use Audit to filter your organization’s change history.'},
 {pattern:/\b(calendar|holidays?|leave|meetings?)\b/,page:'school-engagement',label:'School calendar & family services',text:'Open family services for the school calendar, leave requests, and parent-teacher meetings.'},
 {pattern:/\b(admissions?|inquiries|visitors?)\b/,page:'front-office',label:'Front office & admissions CRM',text:'Open the front office for admissions inquiries and visitor records.'},
 {pattern:/\b(monthly (fee )?billing|monthly fees?|fee batch)\b/,page:'fee-billing',label:'Monthly fee billing',text:'Open Monthly fee billing to preview a batch before you generate invoices.'},
 {pattern:/\b(themes?|branding|colors?|appearance)\b/,page:'school-branding',label:'School appearance',text:'Open School appearance to choose a palette and update branding.'},
 {pattern:/\b(attendance)\b/,page:'attendance',label:'Attendance',text:'Open Attendance to review or record daily marks.'},
 {pattern:/\b(fees?|invoices?|payments?)\b/,page:'invoices',label:'Invoices',text:'Open Invoices to review student fee balances.'},
 {pattern:/\b(enrollment|students?|directory)\b/,page:'students',label:'Students',text:'Open Students to find and manage enrollment records.'}
];
type Message={id:number;author:'You'|'Assistant';text:string;link?:{page:string;label:string}};
type Metric='overview'|'attendance'|'fees'|'enrollment';
const counts=new Intl.NumberFormat('en-IN');
function integer(row:Row,key:string){
 const value=row[key];
 if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0)throw new Error('Invalid dashboard total.');
 return value;
}
function formatSnapshot(row:Row,metric:Metric){
 const sections:string[]=[];
 if(metric==='overview'||metric==='enrollment'){
  const show=(key:string)=>counts.format(integer(row,key));
  sections.push(`Enrollment: ${show('students')} active students, ${show('staff')} staff members, ${show('schools')} schools, and ${show('classes')} classes.`);
 }
 if(metric==='overview'||metric==='attendance'){
  const present=integer(row,'present_today'),marked=integer(row,'marked_today');
  if(present>marked)throw new Error('Invalid attendance totals.');
  const pct=attendancePercent(present,marked);
  sections.push(pct===null?'Attendance today (IST): No attendance has been marked yet.':`Attendance today (IST): ${counts.format(present)} of ${counts.format(marked)} marks were present (${pct}%).`);
 }
 if(metric==='overview'||metric==='fees'){
  const paid=integer(row,'collected_minor'),due=integer(row,'outstanding_minor');
  sections.push(`Fee collection: ${rupees(paid)} collected and ${rupees(due)} outstanding, based on recorded invoice balances.`);
 }
 return sections.join('\n\n');
}
function matchMetric(question:string):Metric|undefined{
 if(/\b(overview|dashboard|summary|snapshot|operations brief)\b/.test(question))return 'overview';
 if(/\b(attendance|present today)\b/.test(question))return 'attendance';
 if(/\b(fee collection|outstanding fees?|fees?|collections?|invoice balances?)\b/.test(question))return 'fees';
 if(/\b(enrollment|enrolment|student count|active students|staff count|class count|number of (students|staff|classes|schools)|how many (active )?(students|staff|classes|schools))\b/.test(question))return 'enrollment';
}
const greeting:Message={id:0,author:'Assistant',text:'Ask me about your organization’s dashboard totals or where to find a school workflow.'};
const help='I can answer questions about enrollment, today’s attendance, fee totals, or where to find a workflow. I can’t look up individual records, change data, or answer open-ended questions.';
export function OperationsAssistant({base,token,tenant,org,nav,onNavigate}:{base:string;token:string;tenant:string;org:string;nav:string[];onNavigate:(page:string)=>void}){
 const [messages,setMessages]=useState<Message[]>([greeting]),[question,setQuestion]=useState(''),[busy,setBusy]=useState(false);
 const pending=useRef<AbortController|null>(null),sequence=useRef(0),bottom=useRef<HTMLDivElement>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 useEffect(()=>{if(messages.length>1&&bottom.current){const chat=bottom.current.parentElement;if(chat)chat.scrollTop=chat.scrollHeight;}},[messages,busy]);
 function add(author:Message['author'],text:string,link?:Message['link']){
  const id=++sequence.current;setMessages(previous=>[...previous.slice(-15),{id,author,text,link}]);
 }
 async function ask(input:string){
  const trimmed=input.trim();if(!trimmed||trimmed.length>240||pending.current)return;
  add('You',trimmed);setQuestion('');
  const query=trimmed.toLowerCase();
  const navigation=/^(where|how (do|can|to)|open|take me)\b|\b(audit|calendar|branding|appearance|monthly billing|admissions|visitors)\b/.test(query)
   ?guidance.find(item=>item.pattern.test(query)&&nav.includes(item.page)):undefined;
  if(navigation){add('Assistant',navigation.text,{page:navigation.page,label:navigation.label});return;}
  if(/\b(yesterday|last week|last month|tomorrow|individual|specific student|student names?|phone|email|address|password)\b/.test(query)){
   add('Assistant',help);return;
  }
  const metric=matchMetric(query);
  if(!metric){add('Assistant',help);return;}
  const controller=new AbortController();pending.current=controller;setBusy(true);
  const timeout=window.setTimeout(()=>controller.abort('timeout'),8000);
  try{
   const row=await request<Row>(base,token,tenantPath(tenant,'dashboard'),'GET',undefined,controller.signal);
   if(!controller.signal.aborted)add('Assistant',formatSnapshot(row,metric)+'\n\nSource: EduSphere dashboard · '+org);
  }catch(error){
   if(pending.current===controller&&(!controller.signal.aborted||controller.signal.reason==='timeout')){
    const text=error instanceof ApiHttpError&&(error.status===401||error.status===403)
     ?'Dashboard access was denied. Check that you are signed in as an administrator for this organization.'
     :'Dashboard figures are unavailable right now. Try again or open Dashboard.';
    add('Assistant',text);
   }
  }finally{window.clearTimeout(timeout);if(pending.current===controller){pending.current=null;if(!controller.signal.aborted||controller.signal.reason==='timeout')setBusy(false);}}
 }
 return <section className="operations-assistant" aria-label="Operations chat">
  <div className="section-head"><div><h2>Chat with the operations assistant</h2><p className="muted">Dashboard totals and workflow help for {org}. Chat is kept on this screen and clears when you leave.</p></div><button type="button" className="secondary" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);setMessages([greeting]);setQuestion('');}}>Clear chat</button></div>
  <div className="operations-log" role="log" aria-label="Conversation" aria-live="polite" tabIndex={0}>
   {messages.map(message=><div key={message.id} className={'operations-message '+(message.author==='You'?'operations-user':'')}>
    <strong>{message.author}</strong><p>{message.text}</p>
    {message.link&&nav.includes(message.link.page)&&<button type="button" className="secondary" onClick={()=>onNavigate(message.link!.page)}>Open {message.link.label}</button>}
   </div>)}
   {busy&&<p className="muted">Reading dashboard totals…</p>}
   <div ref={bottom} aria-hidden="true"/>
  </div>
  <div className="operations-prompts" aria-label="Suggested questions">{examples.map(example=><button type="button" className="secondary" key={example} disabled={busy} onClick={()=>void ask(example)}>{example}</button>)}</div>
  <form className="operations-entry" onSubmit={event=>{event.preventDefault();void ask(question);}}><label>Ask a question<input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="For example: How many active students?" maxLength={240}/></label><button type="submit" disabled={busy||!question.trim()}>Send question</button></form>
 </section>;
}
