import React,{useEffect,useRef,useState} from 'react';
import {request,tenantPath,tenantQueryPath,type Row} from '../../../packages/shared/api';
export function GradingTools({base,token,tenant}:{base:string;token:string;tenant:string}){
 const [school,setSchool]=useState(''),[code,setCode]=useState(''),[version,setVersion]=useState('1'),[bands,setBands]=useState('0:F,50:C,75:B,90:A'),[exam,setExam]=useState(''),[scheme,setScheme]=useState(''),[offset,setOffset]=useState('0'),[result,setResult]=useState<unknown>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const active=useRef<AbortController|null>(null);useEffect(()=>()=>active.current?.abort(),[]);
 async function run(resource:string,body?:Row){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError('');setResult(null);
  try{const value=await request<unknown>(base,token,body?tenantPath(tenant,'grading/'+resource):tenantQueryPath(tenant,'grading/'+resource,{offset}),body?'POST':'GET',body,c.signal);if(!c.signal.aborted)setResult(value)}
  catch(e){if(!c.signal.aborted)setError(String(e))}finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false)}
 }
 return <section><h2>Grading scheme versions</h2><p>Configure inclusive minimum percentage and grade pairs. The zero band is required. Scheme versions and exam assignments are immutable; only unpublished exams in the same school may be assigned.</p>
 <label>School ID<input disabled={busy} value={school} onChange={e=>setSchool(e.target.value)}/></label><label>Scheme code<input disabled={busy} maxLength={40} value={code} onChange={e=>setCode(e.target.value)}/></label><label>Version<input disabled={busy} type="number" min="1" value={version} onChange={e=>setVersion(e.target.value)}/></label><label>Grade bands (minimum:grade)<input disabled={busy} maxLength={1500} value={bands} onChange={e=>setBands(e.target.value)}/></label>
 <button type="button" disabled={busy||!school.trim()||!code.trim()||!version||!bands.trim()} onClick={()=>void run('schemes',{schoolId:school.trim(),code:code.trim(),version,bands})}>Create immutable grading version</button>
 <label>Exam ID<input disabled={busy} value={exam} onChange={e=>setExam(e.target.value)}/></label><label>Grading scheme ID<input disabled={busy} value={scheme} onChange={e=>setScheme(e.target.value)}/></label>
 <button type="button" disabled={busy||!exam.trim()||!scheme.trim()} onClick={()=>void run('assignments',{examId:exam.trim(),schemeId:scheme.trim()})}>Assign version to unpublished exam</button>
 <label>List offset<input type="number" min="0" max="100000" value={offset} onChange={e=>setOffset(e.target.value)}/></label><button type="button" disabled={busy} onClick={()=>void run('schemes')}>List grading versions</button><button type="button" disabled={busy} onClick={()=>void run('assignments')}>List exam assignments</button>
 {error&&<p role="alert">{error}</p>}{busy&&<p role="status">Working…</p>}{result!==null&&<pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(result,null,2)}</pre>}</section>
}
