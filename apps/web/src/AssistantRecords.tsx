import React,{useEffect,useRef,useState} from 'react';
import {request,tenantPath,display,rupees,type Row} from '../../../packages/shared/api';

type Props={base:string;token:string;tenant:string};
type Cap={enabled:boolean;writesEnabled:boolean};
type Page={rows:Row[];nextOffset:number|null;limit:number;offset:number;totals?:{amountMinor:number;paidMinor:number;outstandingMinor:number}};
type Preview={confirmationId:string;studentId:string;admissionNo:string;previousName:string;name:string;expiresAt:string};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

export function AssistantRecords({base,token,tenant}:Props){
 const [cap,setCap]=useState<Cap>(),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [query,setQuery]=useState(''),[students,setStudents]=useState<Page>(),[selected,setSelected]=useState<Row>();
 const [kind,setKind]=useState<'attendance'|'fees'>('attendance'),[from,setFrom]=useState(today),[to,setTo]=useState(today),[result,setResult]=useState<Page>();
 const [name,setName]=useState(''),[preview,setPreview]=useState<Preview>(),[reviewed,setReviewed]=useState(false);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>{const c=new AbortController();setCap(undefined);setStudents(undefined);setSelected(undefined);setResult(undefined);setPreview(undefined);setReviewed(false);setError('');setMessage('');setBusy(false);
  request<Cap>(base,token,tenantPath(tenant,'ai/records/capabilities'),'GET',undefined,c.signal).then(v=>{if(!c.signal.aborted)setCap(v)}).catch(()=>{if(!c.signal.aborted)setError('School record tools are unavailable.')});
  return()=>{c.abort();active.current?.abort();active.current=null};
 },[base,token,tenant]);
 async function run<T,>(path:string,body:Row,onSuccess:(data:T)=>void){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError('');setMessage('');
  try{const data=await request<T>(base,token,tenantPath(tenant,'ai/records/'+path),'POST',body,c.signal);if(!c.signal.aborted)onSuccess(data)}
  catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'School record request failed')}
  finally{if(active.current===c){active.current=null;setBusy(false)}}
 }
 function search(offset=0){setStudents(undefined);setSelected(undefined);setResult(undefined);setPreview(undefined);setReviewed(false);void run<Page>('query',{tool:'search_students',arguments:{query,limit:25,offset}},setStudents)}
 function records(offset=0){if(!selected)return;setResult(undefined);void run<Page>('query',{tool:kind==='fees'?'get_student_fees':'get_student_attendance',arguments:{studentId:selected.id,limit:25,offset,...(kind==='attendance'?{from,to}:{})}},setResult)}
 function choose(student:Row){setSelected(student);setName(String(student.name));setResult(undefined);setPreview(undefined);setReviewed(false);setMessage('');setError('')}
 const columns=kind==='fees'?['reference','amount','paid','due_date']:['day','status'];
 if(!cap?.enabled)return error?<p role="status">{error}</p>:null;
 return <section aria-label="School record assistant"><h3>School records</h3><p>Look up school records using your administrator access. Results stay in this workspace and are not sent to the AI provider.</p>
 {error&&<p className="error" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 <form onSubmit={e=>{e.preventDefault();search()}}><label>Find student<input type="search" maxLength={100} value={query} disabled={busy} onChange={e=>{setQuery(e.target.value);setStudents(undefined);setSelected(undefined);setResult(undefined);setPreview(undefined);setReviewed(false)}} placeholder="Name or admission number"/></label><button disabled={busy}>Search students</button></form>
 {students&&<><div className="table-wrap"><table><thead><tr><th>Name</th><th>Admission number</th><th>Action</th></tr></thead><tbody>{students.rows.map(s=><tr key={String(s.id)}><td>{String(s.name)}</td><td>{String(s.admission_no)}</td><td><button type="button" className="secondary" disabled={busy} onClick={()=>choose(s)}>Select {String(s.admission_no)}</button></td></tr>)}</tbody></table></div>{!students.rows.length&&<p>No matching students.</p>}
 <div className="pagination"><button type="button" disabled={busy||students.offset===0} onClick={()=>search(Math.max(0,students.offset-25))}>Previous students</button><span>Page {Math.floor(students.offset/25)+1}</span><button type="button" disabled={busy||students.nextOffset===null} onClick={()=>search(students.nextOffset??0)}>Next students</button></div></>}
 {selected&&<><h4>{String(selected.name)} · {String(selected.admission_no)}</h4><form onSubmit={e=>{e.preventDefault();records()}}><div className="form-grid"><label>Record type<select aria-label="Record type" value={kind} disabled={busy} onChange={e=>{setKind(e.target.value as 'attendance'|'fees');setResult(undefined)}}><option value="attendance">Attendance</option><option value="fees">Fees</option></select></label>
 {kind==='attendance'&&<><label>From date (IST)<input type="date" required disabled={busy} value={from} onChange={e=>{setFrom(e.target.value);setResult(undefined)}}/></label><label>To date (IST)<input type="date" required disabled={busy} min={from} value={to} onChange={e=>{setTo(e.target.value);setResult(undefined)}}/></label></>}</div><button disabled={busy}>View records</button></form>
 {result&&<>{result.totals&&<p>All invoices: {rupees(result.totals.amountMinor)} · Paid: {rupees(result.totals.paidMinor)} · Outstanding: {rupees(result.totals.outstandingMinor)}</p>}<div className="table-wrap"><table><thead><tr>{columns.map(k=><th key={k}>{k.replace(/_/g,' ')}</th>)}</tr></thead><tbody>{result.rows.map((r,i)=><tr key={i}>{columns.map(k=><td key={k}>{display(k,r[k])}</td>)}</tr>)}</tbody></table></div>{!result.rows.length&&<p>No records for this selection.</p>}
 <div className="pagination"><button type="button" disabled={busy||result.offset===0} onClick={()=>records(Math.max(0,result.offset-25))}>Previous records</button><span>Page {Math.floor(result.offset/25)+1}</span><button type="button" disabled={busy||result.nextOffset===null} onClick={()=>records(result.nextOffset??0)}>Next records</button></div></>}
 {cap.writesEnabled&&<form onSubmit={e=>{e.preventDefault();setPreview(undefined);setReviewed(false);void run<Preview>('preview',{studentId:selected.id,name},setPreview)}}><h4>Update student name</h4><label>New name<input required maxLength={150} value={name} disabled={busy} onChange={e=>{setName(e.target.value);setPreview(undefined);setReviewed(false)}}/></label><button disabled={busy||name.trim()===selected.name}>Preview name update</button></form>}
 {preview&&<div role="group" aria-label="Confirm student name update"><p>Admission number: {preview.admissionNo}</p><p>Change “{preview.previousName}” to “{preview.name}”.</p><p>Preview expires at {new Date(preview.expiresAt).toLocaleTimeString()}.</p><label><input type="checkbox" checked={reviewed} disabled={busy} onChange={e=>setReviewed(e.target.checked)}/>I checked the student and the new name.</label><div className="actions"><button type="button" disabled={busy||!reviewed||Date.parse(preview.expiresAt)<=Date.now()} onClick={()=>{const change=preview;setPreview(undefined);setReviewed(false);void run<Row>('confirm',{confirmationId:change.confirmationId},()=>{setSelected({...selected,name:change.name});setName(change.name);setStudents(undefined);setMessage('Student name updated.')})}}>Confirm name update</button><button type="button" className="secondary" disabled={busy} onClick={()=>{setPreview(undefined);setReviewed(false)}}>Cancel update</button></div></div>}
 </>}{busy&&<p role="status">Working…</p>}
 </section>;
}
