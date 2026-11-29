import React,{useEffect,useState,useRef} from 'react';
import {request,tenantPath} from '../../../packages/shared/api';
type Dataset={resource:string;columns:string[]};
type Catalog={datasets:Dataset[]};
type Page={tenant:string;resource:string;rows:unknown[];nextCursor:string|null;through:number|null};
export function ExportTools({base,token,tenant}:{base:string;token:string;tenant:string}){
 const [catalog,setCatalog]=useState<Dataset[]>([]),[resource,setResource]=useState(''),[pageNumber,setPageNumber]=useState(1),[after,setAfter]=useState<string|null>(null),[through,setThrough]=useState<number|null>(null),[next,setNext]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const activeDownload=useRef<AbortController|null>(null);
 useEffect(()=>()=>{activeDownload.current?.abort();activeDownload.current=null},[base,token,tenant]);
 useEffect(()=>{const c=new AbortController();setCatalog([]);setResource('');setPageNumber(1);setAfter(null);setThrough(null);setNext(null);setError('');request<Catalog>(base,token,tenantPath(tenant,'export/catalog'),'GET',undefined,c.signal).then(v=>{if(!c.signal.aborted){setCatalog(v.datasets);setResource(v.datasets[0]?.resource||'')}}).catch(()=>{if(!c.signal.aborted)setError('Export catalog unavailable')});return()=>c.abort()},[base,token,tenant]);
 const reset=(value:string)=>{setResource(value);setPageNumber(1);setAfter(null);setThrough(null);setNext(null);setMessage('')};
 async function download(){
  if(!resource||busy)return;
  const c=new AbortController();activeDownload.current=c;
  setBusy(true);setError('');setMessage('');
  try{
   const params=new URLSearchParams({limit:'100'});if(after!==null)params.set('after',after);if(through!==null)params.set('through',String(through));
   const page=await request<Page>(base,token,tenantPath(tenant,'export/records/'+resource)+'?'+params,'GET',undefined,c.signal);
   if(c.signal.aborted)return;
   const url=URL.createObjectURL(new Blob([JSON.stringify(page,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='edusphere-'+resource+'-page-'+pageNumber+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   setThrough(page.through);setNext(page.nextCursor);setMessage(page.rows.length+' records downloaded. Keep this confidential file in approved storage.');
  }catch{if(!c.signal.aborted)setError('Export failed. Refresh and retry.')}finally{if(activeDownload.current===c){activeDownload.current=null;setBusy(false)}}
 }
 return <div><h2>Tenant logical data export</h2><p>Confidential administrative export. Download one dataset page at a time. This is not a point-in-time backup; document bytes are downloaded separately.</p><label>Export dataset<select disabled={busy||!catalog.length} value={resource} onChange={e=>reset(e.target.value)}>{catalog.map(d=><option key={d.resource} value={d.resource}>{d.resource}</option>)}</select></label><p>Page: {pageNumber}</p><div className="actions"><button type="button" disabled={busy||!resource} onClick={()=>void download()}>Download export page</button><button type="button" disabled={busy||next===null} onClick={()=>{if(next!==null){setAfter(next);setPageNumber(n=>n+1);setNext(null);setMessage('')}}}>Next export page</button><button type="button" disabled={busy} onClick={()=>reset(resource)}>Restart export</button></div>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</div>
}
