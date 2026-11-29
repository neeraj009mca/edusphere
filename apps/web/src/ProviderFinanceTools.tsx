import React,{useEffect,useRef,useState} from 'react';
import {request,tenantPath,tenantQueryPath,type Row} from '../../../packages/shared/api';
export function ProviderFinanceTools({base,token,tenant,platform}:{base:string;token:string;tenant:string;platform:boolean}){
 const [id,setId]=useState(''),[payment,setPayment]=useState(''),[providerId,setProviderId]=useState(''),[amount,setAmount]=useState(''),[reason,setReason]=useState(''),[evidence,setEvidence]=useState(''),[result,setResult]=useState<unknown>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[offset,setOffset]=useState('0');
 const active=useRef<AbortController|null>(null);useEffect(()=>()=>active.current?.abort(),[]);
 function uuid(value:string){if(!/^[0-9a-f-]{36}$/i.test(value))throw Error('Enter a valid ID');return value.toLowerCase()}
 async function run(action:string){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError('');setResult(null);
  try{
   const t=uuid(tenant),admin=(path:string)=>tenantPath(t,path),operator=(path:string)=>'/platform/tenants/'+t+'/'+path;
   let path:string,body:Row|undefined,method='POST';
   if(action==='list'){method='GET';path=platform?operator('provider-refunds')+'?'+new URLSearchParams({offset}):tenantQueryPath(t,'provider-refunds',{offset})}
   else if(action==='checkout'){path=admin('hosted-checkouts/'+uuid(id)+'/reconcile');body={providerLink:providerId.trim()}}
   else if(action==='request'){path=admin('provider-refunds');body={paymentId:uuid(payment),providerRefundId:providerId.trim(),amountMinor:amount.trim(),reason:reason.trim(),evidenceReference:evidence.trim()}}
   else if(action==='post'){path=admin('provider-refunds/'+uuid(id)+'/reconcile');body={}}
   else {path=operator('provider-refunds/'+uuid(id)+'/review');body={status:action,reason:reason.trim()}}
   const value=await request<unknown>(base,token,path,method,body,c.signal);if(!c.signal.aborted)setResult(value);
  }catch(e){if(!c.signal.aborted)setError(String(e))}finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false)}
 }
 return <section><h2>Provider finance reconciliation</h2><p>For verified provider records only. Refunds must already have been processed externally; this workflow never initiates a transfer.</p>
 <label>Record ID (checkout or refund request)<input disabled={busy} value={id} onChange={e=>setId(e.target.value)}/></label>
 {!platform&&<><label>Provider link or refund ID<input disabled={busy} value={providerId} onChange={e=>setProviderId(e.target.value)}/></label><button type="button" disabled={busy} onClick={()=>void run('checkout')}>Verify and reconcile payment link</button><label>Local payment ID<input disabled={busy} value={payment} onChange={e=>setPayment(e.target.value)}/></label><label>Refund amount (paise)<input disabled={busy} value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>Approval evidence reference<input disabled={busy} value={evidence} onChange={e=>setEvidence(e.target.value)}/></label></>}
 <label>Reason<input disabled={busy} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 {platform?<><button type="button" disabled={busy} onClick={()=>void run('APPROVED')}>Approve refund reconciliation</button><button type="button" disabled={busy} onClick={()=>void run('REJECTED')}>Reject refund reconciliation</button></>:<><button type="button" disabled={busy} onClick={()=>void run('request')}>Request refund reconciliation approval</button><button type="button" disabled={busy} onClick={()=>void run('post')}>Verify processed refund and post ledger</button></>}
 <label>List offset<input type="number" min="0" max="100000" value={offset} onChange={e=>setOffset(e.target.value)}/></label><button type="button" disabled={busy} onClick={()=>void run('list')}>List refund review requests</button>
 {busy&&<p role="status">Working…</p>}{error&&<p role="alert">{error}</p>}{result!==null&&<pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(result,null,2)}</pre>}</section>
}
