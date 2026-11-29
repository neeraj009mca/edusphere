import React,{useState} from 'react';
import {request,tenantPath,type Row} from '../../../packages/shared/api';
type Props={base:string;token:string;tenant:string};
export function LeaveLibraryTools({base,token,tenant}:Props){
 const [staff,setStaff]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState(''),[kind,setKind]=useState('ANNUAL'),[reason,setReason]=useState(''),[id,setId]=useState(''),[copy,setCopy]=useState(''),[student,setStudent]=useState(''),[expiry,setExpiry]=useState(''),[due,setDue]=useState(''),[decision,setDecision]=useState('APPROVED'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<unknown>(null);
 const api=(path:string,method='GET',body?:Row)=>request<unknown>(base,token,tenantPath(tenant,path),method,body);
 const uuid=(v:string)=>{if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))throw Error('Enter a valid record ID');return v.toLowerCase()};
 const run=async(fn:()=>Promise<unknown>)=>{setBusy(true);setError('');setResult(null);try{setResult(await fn())}catch(e){setError(String(e))}finally{setBusy(false)}};
 const button=(label:string,fn:()=>Promise<unknown>)=><button type="button" disabled={busy} onClick={()=>void run(fn)}>{label}</button>;
 return <div><h2>Staff leave and library operations</h2><p className="muted">School administrators record administrative leave and copy-level reservations. These actions do not calculate leave entitlements, fines or payroll.</p>
 <label>Operation record ID<input value={id} onChange={e=>setId(e.target.value)} placeholder="Leave, reservation or loan ID"/></label>
 <label>Administrative reason (avoid sensitive details)<input value={reason} maxLength={500} onChange={e=>setReason(e.target.value)}/></label>
 <h3>Staff leave</h3><label>Staff ID<input value={staff} onChange={e=>setStaff(e.target.value)}/></label>
 <label>Leave starts<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
 <label>Leave ends<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label>
 <label>Leave kind<select value={kind} onChange={e=>setKind(e.target.value)}>{['ANNUAL','SICK','UNPAID','OTHER'].map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Leave decision<select value={decision} onChange={e=>setDecision(e.target.value)}>{['APPROVED','REJECTED','CANCELLED'].map(v=><option key={v}>{v}</option>)}</select></label>
 <div className="actions">{button('List staff leave',()=>api('staff-leave'))}{button('Record leave request',()=>api('staff-leave','POST',{staffId:uuid(staff),startsOn:start,endsOn:end,kind,reason}))}{button('Save leave decision',()=>api('staff-leave/'+uuid(id)+'/decision','PUT',{status:decision,reason}))}</div>
 <h3>Library reservation and renewal</h3><label>Library copy ID<input value={copy} onChange={e=>setCopy(e.target.value)}/></label><label>Student ID<input value={student} onChange={e=>setStudent(e.target.value)}/></label>
 <label>Reservation expires<input type="date" value={expiry} onChange={e=>setExpiry(e.target.value)}/></label><label>New loan due date<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label>
 <div className="actions">{button('List library reservations',()=>api('library-reservations'))}{button('Reserve copy',()=>api('library-reservations','POST',{copyId:uuid(copy),studentId:uuid(student),expiresOn:expiry}))}{button('Cancel reservation',()=>api('library-reservations/'+uuid(id)+'/cancel','POST',{reason}))}{button('Renew loan',()=>api('library-loans/'+uuid(id)+'/renew','POST',{dueOn:due,reason}))}</div>
 {error&&<p role="alert">{error}</p>}{busy&&<p role="status">Working…</p>}{result!==null&&<pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(result,null,2)}</pre>}</div>
}
