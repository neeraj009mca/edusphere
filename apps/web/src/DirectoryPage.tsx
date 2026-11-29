import React,{useEffect,useState} from 'react';
import {request,tenantPath,display,type Row} from '../../../packages/shared/api';
type Result={rows:Row[];nextOffset:number|null;limit:number;offset:number};
const label=(key:string)=>key.replace(/_/g,' ');
export function DirectoryPage({base,token,tenant,resource,revision}:{base:string;token:string;tenant:string;resource:'students'|'staff';revision:number}){
 const [q,setQ]=useState(''),[offset,setOffset]=useState(0),[data,setData]=useState<Result|null>(null),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);
 const size=25;
 useEffect(()=>{const c=new AbortController();setData(null);setError('');
 const query=new URLSearchParams({q,limit:String(size),offset:String(offset)});
 request<Result>(base,token,tenantPath(tenant,'directory/'+resource)+'?'+query,'GET',undefined,c.signal).then(v=>{if(!c.signal.aborted)setData(v)}).catch(()=>{if(!c.signal.aborted)setError('Directory unavailable')});
 return()=>c.abort()},[base,token,tenant,resource,q,offset,revision,refresh]);
 const columns=resource==='students'?['id','school_id','class_id','admission_no','name','active']:['id','school_id','name','employee_no'];
 return <section><div className="section-head"><h2>Overview</h2><button type="button" className="secondary" onClick={()=>setRefresh(n=>n+1)}>Refresh</button></div>
 <div className="table-toolbar"><label className="search-label">Search records<input type="search" maxLength={100} placeholder="Search name or record number" value={q} onChange={e=>{setQ(e.target.value);setOffset(0)}}/></label><span className="muted">Server-side search · maximum 25 per page</span></div>
 {error?<p role="alert">{error}</p>:!data?<p role="status">Loading records…</p>:data.rows.length===0?<p className="empty">No matching records.</p>:<div className="table-wrap"><table><thead><tr>{columns.map(k=><th scope="col" key={k}>{label(k)}</th>)}</tr></thead><tbody>{data.rows.map(r=><tr key={String(r.id)}>{columns.map(k=><td key={k}>{display(k,r[k])}</td>)}</tr>)}</tbody></table></div>}
 <div className="pagination"><button type="button" disabled={!data||offset===0} onClick={()=>setOffset(n=>Math.max(0,n-size))}>Previous</button><span>Page {Math.floor(offset/size)+1}</span><button type="button" disabled={!data||data.nextOffset===null} onClick={()=>{if(data?.nextOffset!=null)setOffset(data.nextOffset)}}>Next</button></div>
 </section>;
}
