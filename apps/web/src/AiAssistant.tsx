import React,{useEffect,useRef,useState} from 'react';
import {request,tenantPath,type Row} from '../../../packages/shared/api';
import {AssistantRecords} from './AssistantRecords';

const labels:Record<string,string>={overview:'Operations report',attendance:'Attendance',billing:'Fee collection',homework:'Homework workflow',calendar:'Calendar and family services',privacy:'Privacy requests'};
type Cap={enabled:boolean;topics:string[];provider:string};
type Reply={answer:string;sources:string[];provider:string;inputTokens:number|null;outputTokens:number|null;estimatedUsd:number|null};
type Turn={question:string;reply:Reply};
export function AiAssistant({base,token,tenant,admin}:{base:string;token:string;tenant:string;admin:boolean}){
 const [cap,setCap]=useState<Cap>(),[turns,setTurns]=useState<Turn[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[usage,setUsage]=useState<Row[]>();
 const conversation=useRef(crypto.randomUUID()),pending=useRef<AbortController|null>(null);
 useEffect(()=>{const c=new AbortController();request<Cap>(base,token,tenantPath(tenant,'ai/capabilities'),'GET',undefined,c.signal).then(x=>{if(!c.signal.aborted)setCap(x)}).catch(()=>{if(!c.signal.aborted)setError('AI availability could not be checked.')});return()=>{c.abort();pending.current?.abort()}},[base,token,tenant]);
 async function ask(topic?:string,followUp?:string){
  if(pending.current||!cap?.enabled)return;const c=new AbortController();pending.current=c;setBusy(true);setError('');
  const question=topic?labels[topic]:followUp==='explain'?'Explain more simply':'Suggest next steps';
  try{const reply=await request<Reply>(base,token,tenantPath(tenant,'ai/chat'),'POST',{conversation:conversation.current,topic:topic??null,followUp:followUp??null},c.signal);
   if(!c.signal.aborted)setTurns(t=>[...t.slice(-9),{question,reply}]);
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'AI request failed');}
  finally{if(pending.current===c){pending.current=null;setBusy(false)}}
 }
 async function clear(){if(busy)return;const previous=conversation.current;conversation.current=crypto.randomUUID();setTurns([]);setError('');try{await request(base,token,tenantPath(tenant,'ai/clear'),'POST',{conversation:previous})}catch{setError('Local chat cleared; server topic memory expires automatically.')}}
 async function loadUsage(){try{setUsage(await request<Row[]>(base,token,tenantPath(tenant,'ai/usage')))}catch{setError('Usage is unavailable.')}}
 return <section className="operations-assistant" aria-label="AI assistant"><h2>AI assistant</h2><p>AI-generated suggestions can be inaccurate. Verify against EduSphere. Only approved workflow topics are sent; authorized administrators may also send aggregate dashboard figures. Individual records are not sent to the AI provider.</p>
 {cap&&!cap.enabled&&<p role="status">AI is not enabled for this organization. Contact your administrator.</p>}
 {error&&<p className="error" role="alert">{error}</p>}
 {cap?.enabled&&<><p className="muted">Provider: {cap.provider}. Use only the approved topics below.</p><div className="operations-prompts">{cap.topics.map(t=><button key={t} type="button" disabled={busy} onClick={()=>void ask(t)}>{labels[t]??t}</button>)}</div>
 <div className="operations-log" role="log" aria-label="AI conversation" aria-live="polite">{turns.map((t,i)=><div key={i}><div className="operations-message operations-user"><strong>You</strong><p>{t.question}</p></div><div className="operations-message"><strong>AI assistant</strong><p style={{whiteSpace:'pre-wrap'}}>{t.reply.answer}</p><small>Context: {t.reply.sources.join(', ')} · {t.reply.provider}</small></div></div>)}{busy&&<p>Generating…</p>}</div>
 <div className="operations-prompts"><button type="button" disabled={busy||!turns.length} onClick={()=>void ask(undefined,'explain')}>Explain more simply</button><button type="button" disabled={busy||!turns.length} onClick={()=>void ask(undefined,'next_steps')}>Suggest next steps</button><button type="button" disabled={busy} onClick={()=>void clear()}>Clear AI chat</button></div></>}
 {admin&&cap?.enabled&&<><button type="button" className="secondary" onClick={()=>void loadUsage()}>View today's AI usage (UTC)</button>{usage&&<pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(usage,null,2)}</pre>}</>}
 {admin&&<AssistantRecords base={base} token={token} tenant={tenant}/>}
 </section>;
}
