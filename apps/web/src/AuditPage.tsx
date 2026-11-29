import React,{useEffect,useState} from 'react';
import {request,tenantPath,display,type Row} from '../../../packages/shared/api';
import {csvRows} from '../../../packages/shared/view';
type Filters={actor:string;action:string;target:string;from:string;to:string};
type Result={rows:Row[];through:string;nextBefore:string|null;limit:number};
type Cursor={before?:string;through?:string};
const empty:Filters={actor:'',action:'',target:'',from:'',to:''};
const columns=['id','created_at','actor','action','target_id'];
export function AuditPage({base,token,tenant}:{base:string;token:string;tenant:string}){
 const [draft,setDraft]=useState<Filters>(empty),[filters,setFilters]=useState<Filters>(empty);
 const [history,setHistory]=useState<Cursor[]>([{}]),[result,setResult]=useState<Result|null>(null);
 const [error,setError]=useState(''),[revision,setRevision]=useState(0);
 const cursor=history[history.length-1];
 useEffect(()=>{
  const controller=new AbortController();setResult(null);setError('');
  const query=new URLSearchParams({limit:'25'});
  Object.entries(filters).forEach(([key,value])=>{if(value.trim())query.set(key,value.trim())});
  if(cursor.before)query.set('before',cursor.before);
  if(cursor.through)query.set('through',cursor.through);
  request<Result>(base,token,tenantPath(tenant,'audit-search')+'?'+query,'GET',undefined,controller.signal)
   .then(value=>{if(!controller.signal.aborted)setResult(value)})
   .catch(()=>{if(!controller.signal.aborted)setError('Audit history could not be loaded. Check the filters and your administrator access, then retry.')});
  return()=>controller.abort();
 },[base,token,tenant,filters,cursor,revision]);
 function restart(){setResult(null);setHistory([{}]);setRevision(n=>n+1)}
 function download(){if(!result)return;const url=URL.createObjectURL(new Blob(['\uFEFF',csvRows(result.rows)],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='edusphere-audit-page.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <section aria-label="Audit explorer"><div className="section-head"><h2>Audit explorer</h2><button className="secondary" type="button" onClick={restart}>Refresh latest</button></div>
 <p className="muted">Search the full audit history. Dates use UTC. New events appear when you refresh; page navigation keeps the same event boundary.</p>
 <form onSubmit={event=>{event.preventDefault();setFilters({...draft});restart()}}>
 <div className="audit-filters">
 <label>Actor (exact)<input value={draft.actor} maxLength={255} onChange={e=>setDraft({...draft,actor:e.target.value})}/></label>
 <label>Action (exact)<input value={draft.action} maxLength={100} placeholder="e.g. MEMBERSHIP_CHANGE" onChange={e=>setDraft({...draft,action:e.target.value})}/></label>
 <label>Target record ID<input value={draft.target} pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" onChange={e=>setDraft({...draft,target:e.target.value})}/></label>
 <label>From date (UTC)<input type="date" value={draft.from} max={draft.to||undefined} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
 <label>Through date (UTC)<input type="date" value={draft.to} min={draft.from||undefined} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
 </div><div className="actions"><button type="submit">Search audit history</button><button className="secondary" type="button" onClick={()=>{setDraft(empty);setFilters(empty);restart()}}>Clear filters</button><button className="secondary" type="button" disabled={!result?.rows.length} onClick={download}>Export this page (CSV)</button></div>
 </form>
 {error?<p role="alert">{error}</p>:!result?<p role="status">Loading audit events…</p>:result.rows.length===0?<p className="empty">No audit events match these filters.</p>:<div className="table-wrap"><table><caption className="muted">Audit events · newest first · up to 25 per page</caption><thead><tr>{columns.map(key=><th scope="col" key={key}>{key.replace(/_/g,' ')}</th>)}</tr></thead><tbody>{result.rows.map(row=><tr key={String(row.id)}>{columns.map(key=><td key={key}>{display(key,row[key])}</td>)}</tr>)}</tbody></table></div>}
 <div className="pagination"><button type="button" className="secondary" disabled={!result||history.length===1} onClick={()=>{setResult(null);setHistory(h=>h.slice(0,-1))}}>Previous</button><span>Page {history.length}</span><button type="button" className="secondary" disabled={!result?.nextBefore} onClick={()=>{if(result?.nextBefore){setHistory(h=>[...h.map(c=>({...c,through:result.through})),{before:result.nextBefore!,through:result.through}]);setResult(null)}}}>Next</button><button type="button" className="secondary" onClick={()=>setRevision(n=>n+1)}>Retry</button></div>
 </section>;
}
