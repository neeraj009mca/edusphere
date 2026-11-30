import React,{useEffect,useRef,useState} from 'react';
import {request,tenantPath,type Row} from '../../../packages/shared/api';
type Overview={classes:Row[];runs:Row[];documents:Row[]};
type Preview={digest:string;studentCount:number;students:Row[]};
export function StudentLifecyclePage({base,token,tenant}:{base:string;token:string;tenant:string}){
 const [data,setData]=useState<Overview>(),[source,setSource]=useState(''),[target,setTarget]=useState(''),[preview,setPreview]=useState<Preview>(),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false),[doc,setDoc]=useState(''),[decision,setDecision]=useState('VERIFIED'),[evidence,setEvidence]=useState(''),[reviewReason,setReviewReason]=useState(''),[history,setHistory]=useState<Row[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const runId=useRef(''),reviewId=useRef(''),running=useRef(false);
 const path=(suffix='')=>tenantPath(tenant,'student-lifecycle'+suffix);
 async function refresh(signal?:AbortSignal){const overview=await request<Overview>(base,token,path(),'GET',undefined,signal);if(!signal?.aborted)setData(overview);}
 useEffect(()=>{const c=new AbortController();refresh(c.signal).catch(e=>{if(!c.signal.aborted)setError(String(e))});return()=>c.abort()},[base,token,tenant]);
 function reset(){setPreview(undefined);setConfirmed(false);runId.current='';}
 async function perform(fn:()=>Promise<void>){if(running.current)return;running.current=true;setBusy(true);setError('');setMessage('');try{await fn()}catch(e){setError(e instanceof Error?e.message:'Request failed')}finally{running.current=false;setBusy(false)}}
 async function loadHistory(id:string){setHistory([]);if(id)setHistory(await request<Row[]>(base,token,path('/documents/'+id+'/reviews')))}
 const cls=(r:Row)=>String(r.school)+' · '+String(r.name)+' · '+String(r.academic_year);
 const date=(v:unknown)=>String(v??'');
 return <section className="record-editor"><h2>Student lifecycle</h2>
 {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="success" role="status">{message}</p>}
 {!data?<p role="status">Loading lifecycle records…</p>:<>
 <h3>Batch promotion</h3><p className="muted">All active students in the source class will move to a class in a later, started, open academic year. Preview and confirm before committing.</p>
 <div className="form-grid"><label>Source class<select disabled={busy} value={source} onChange={e=>{setSource(e.target.value);reset()}}><option value="">Select class</option>{data.classes.map(r=><option key={String(r.id)} value={String(r.id)}>{cls(r)}</option>)}</select></label>
 <label>Target class<select disabled={busy} value={target} onChange={e=>{setTarget(e.target.value);reset()}}><option value="">Select class</option>{data.classes.filter(r=>!r.closed_at&&r.id!==source).map(r=><option key={String(r.id)} value={String(r.id)}>{cls(r)}</option>)}</select></label></div>
 <button type="button" disabled={busy||!source||!target||source===target} onClick={()=>void perform(async()=>{reset();const result=await request<Preview>(base,token,path('/promotions/preview'),'POST',{sourceClassId:source,targetClassId:target});setPreview(result);runId.current=crypto.randomUUID()})}>Preview promotion</button>
 {preview&&<><p>{preview.studentCount} active students:</p><ul>{preview.students.map(r=><li key={String(r.id)}>{String(r.name)} · {String(r.admission_no)}</li>)}</ul><label>Reason<input disabled={busy} maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);setConfirmed(false)}}/></label><label><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I reviewed the roster and approve this promotion.</label>
 <button type="button" disabled={busy||!confirmed||!reason.trim()} onClick={()=>void perform(async()=>{const result=await request<Row>(base,token,path('/promotions/commit'),'POST',{requestId:runId.current,sourceClassId:source,targetClassId:target,digest:preview.digest,reason,confirmed:true});setMessage('Promotion recorded: '+String(result.studentCount)+' students.');reset();setReason('');await refresh()})}>Commit promotion</button></>}
 <h3>Recent promotion runs</h3>{data.runs.length?<ul>{data.runs.map(r=><li key={String(r.id)}>{date(r.created_at)} · {String(r.student_count)} students · {String(r.reason)}</li>)}</ul>:<p>No promotion runs.</p>}
 <h3>Document verification</h3><p className="muted">Record a human review after checking the original evidence. This is not automated authenticity verification.</p>
 <label>Document<select disabled={busy} value={doc} onChange={e=>{const id=e.target.value;setDoc(id);reviewId.current='';setEvidence('');setReviewReason('');void perform(()=>loadHistory(id))}}><option value="">Select document</option>{data.documents.map(r=><option key={String(r.id)} value={String(r.id)}>{String(r.student_name)} · {String(r.filename)} · {String(r.decision)}</option>)}</select></label>
 {doc&&<><div className="form-grid"><label>Decision<select disabled={busy} value={decision} onChange={e=>{setDecision(e.target.value);reviewId.current=''}}><option>VERIFIED</option><option>REJECTED</option></select></label><label>Evidence reference<input disabled={busy} maxLength={200} value={evidence} onChange={e=>{setEvidence(e.target.value);reviewId.current=''}}/></label><label>Review reason<input disabled={busy} maxLength={500} value={reviewReason} onChange={e=>{setReviewReason(e.target.value);reviewId.current=''}}/></label></div>
 <button type="button" disabled={busy||!evidence.trim()||!reviewReason.trim()} onClick={()=>void perform(async()=>{if(!reviewId.current)reviewId.current=crypto.randomUUID();await request(base,token,path('/documents/'+doc+'/reviews'),'POST',{requestId:reviewId.current,decision,evidenceReference:evidence,reason:reviewReason});setMessage('Document review recorded.');reviewId.current='';setEvidence('');setReviewReason('');await refresh();await loadHistory(doc)})}>Record review</button>
 <h4>Review history</h4>{history.length?<ul>{history.map(r=><li key={String(r.id)}>{date(r.created_at)} · {String(r.decision)} · {String(r.evidence_reference)} · {String(r.reason)}</li>)}</ul>:<p>No reviews recorded.</p>}</>}
 </>}
 </section>;
}
