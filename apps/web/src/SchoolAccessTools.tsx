import React,{useEffect,useRef,useState} from 'react';
import {request,tenantPath,tenantQueryPath,type Row} from '../../../packages/shared/api';
const actions=[
 {label:'Create directory role',path:'school-access/roles',method:'POST',fields:['name','permission']},
 {label:'Disable directory role',path:'school-access/roles/:id/disable',method:'POST',fields:['id']},
 {label:'Grant school access',path:'school-access/grants',method:'POST',fields:['roleId','schoolId','subject']},
 {label:'Revoke school grant',path:'school-access/grants/:id/revoke',method:'POST',fields:['id']},
 {label:'Assign class to branch',path:'branch-access/classes/:id',method:'PUT',fields:['id','branchId']},
 {label:'Clear class branch',path:'branch-access/classes/:id/clear',method:'POST',fields:['id']},
 {label:'Assign staff to branch',path:'branch-access/staff/:id',method:'PUT',fields:['id','branchId']},
 {label:'Clear staff branch',path:'branch-access/staff/:id/clear',method:'POST',fields:['id']},
 {label:'Grant branch access',path:'branch-access/grants',method:'POST',fields:['roleId','branchId','subject']},
 {label:'Revoke branch grant',path:'branch-access/grants/:id/revoke',method:'POST',fields:['id']}
];
const lists=['school-access/roles','school-access/grants','branch-access/classes','branch-access/staff','branch-access/grants'];
export function SchoolAccessTools({base,token,tenant}:{base:string;token:string;tenant:string}){
 const [action,setAction]=useState(0),[values,setValues]=useState<Record<string,string>>({}),[resource,setResource]=useState(lists[0]),[offset,setOffset]=useState('0'),[result,setResult]=useState<unknown>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const active=useRef<AbortController|null>(null);useEffect(()=>()=>active.current?.abort(),[]);
 async function run(path:string,method='GET',body?:Row){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setResult(null);setError('');
  try{const value=await request<unknown>(base,token,method==='GET'?tenantQueryPath(tenant,path,{offset}):tenantPath(tenant,path),method,body,c.signal);if(!c.signal.aborted)setResult(value)}
  catch(e){if(!c.signal.aborted)setError(String(e))}finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false)}
 }
 const current=actions[action];
 function submit(){let path=current.path;const body:Row={};for(const field of current.fields){const value=(values[field]||'').trim();if(!value){setError('Required: '+field);return}if(field==='id'){if(!/^[0-9a-f-]{36}$/i.test(value)){setError('Invalid record ID');return}path=path.replace(':id',value.toLowerCase())}else body[field]=value}void run(path,current.method,body)}
 return <section><h2>School and branch directory access</h2><p>Directory-only permissions for active teachers. Branch grants cover explicitly assigned classes or staff, not other branches or administrative actions. Existing school-wide grants retain their scope.</p>
 <label>Records<select value={resource} onChange={e=>setResource(e.target.value)}>{lists.map(x=><option key={x}>{x}</option>)}</select></label><label>List offset<input type="number" min="0" max="100000" value={offset} onChange={e=>setOffset(e.target.value)}/></label><button type="button" disabled={busy} onClick={()=>void run(resource)}>List access records</button>
 <label>Operation<select disabled={busy} value={action} onChange={e=>{setAction(Number(e.target.value));setValues({})}}>{actions.map((x,i)=><option key={x.label} value={i}>{x.label}</option>)}</select></label>
 {current.fields.map(field=><label key={field}>{field}{field==='permission'?<select disabled={busy} value={values[field]||''} onChange={e=>setValues(v=>({...v,[field]:e.target.value}))}><option value="">Choose permission</option><option>STUDENT_DIRECTORY_READ</option><option>STAFF_DIRECTORY_READ</option></select>:<input disabled={busy} value={values[field]||''} onChange={e=>setValues(v=>({...v,[field]:e.target.value}))}/>}</label>)}
 <button type="button" disabled={busy} onClick={submit}>Save access change</button>{busy&&<p role="status">Working…</p>}{error&&<p role="alert">{error}</p>}{result!==null&&<pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(result,null,2)}</pre>}</section>
}
