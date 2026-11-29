import React,{useState} from 'react';
import {request,tenantPath,tenantQueryPath,type Row} from '../../../packages/shared/api';
const actions=[
 {label:'Assign driver',resource:'driver-assignments',method:'POST',fields:['vehicleId','staffId']},
 {label:'Release driver',resource:'driver-assignments/:id/release',method:'POST',fields:['id','reason']},
 {label:'Assign transport stops',resource:'transport-stop-assignments/:id',method:'PUT',fields:['id','pickupStopId','dropoffStopId']},
 {label:'Reserve hostel room',resource:'hostel-reservations',method:'POST',fields:['roomId','studentId','startsOn','endsOn']},
 {label:'Cancel hostel reservation',resource:'hostel-reservations/:id/cancel',method:'POST',fields:['id','reason']},
 {label:'Invoice monthly hostel fee (minor units)',resource:'hostel-fee-charges',method:'POST',fields:['allocationId','periodStart','reference','amountMinor','dueDate','reason']},
 {label:'Assess library fine',resource:'library-fines',method:'POST',fields:['loanId','dailyMinor','reason']},
 {label:'Resolve library fine (PAID/WAIVED)',resource:'library-fines/:id/resolution',method:'PUT',fields:['id','status','reference']},
 {label:'Create supplier',resource:'suppliers',method:'POST',fields:['schoolId','name','code']},
 {label:'Create purchase order',resource:'purchase-orders',method:'POST',fields:['supplierId','itemId','reference','quantity','unitMinor']},
 {label:'Purchase decision (APPROVED/RECEIVED/CANCELLED)',resource:'purchase-orders/:id/decision',method:'PUT',fields:['id','status','reason']}
];
const resources=['driver-assignments','transport-stop-assignments','hostel-reservations','hostel-fee-charges','library-fines','suppliers','purchase-orders'];
export function AdvancedOperationsTools({base,token,tenant}:{base:string;token:string;tenant:string}){
 const [action,setAction]=useState(0),[values,setValues]=useState<Record<string,string>>({}),[resource,setResource]=useState(resources[0]),[offset,setOffset]=useState('0'),[result,setResult]=useState<unknown>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const config=actions[action];
 const run=async(fn:()=>Promise<unknown>)=>{setBusy(true);setError('');setResult(null);try{setResult(await fn())}catch(e){setError(String(e))}finally{setBusy(false)}};
 const api=(path:string,method='GET',body?:Row)=>request<unknown>(base,token,tenantPath(tenant,'advanced-operations/'+path),method,body);
 async function save(){const body:Row={};let path=config.resource;for(const field of config.fields){const value=(values[field]||'').trim();if(!value)throw Error('Required: '+field);if(field==='id'){if(!/^[0-9a-f-]{36}$/i.test(value))throw Error('Invalid record ID');path=path.replace(':id',encodeURIComponent(value));}else body[field]=value;}return api(path,config.method,body)}
 return <div><h2>Advanced school operations</h2><p>Driver and stop assignments, room holds, monthly hostel invoices, fine records and supplier receiving. Enter the school-approved hostel charge in paise and the first day of the billing month; fees use the existing invoice/payment ledger. Fine resolution records an already verified payment or waiver; it does not collect money. Purchase receiving changes stock, not supplier payment.</p>
 <label>List records<select value={resource} onChange={e=>{setResource(e.target.value);setOffset('0')}}>{resources.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>List offset<input type="number" min="0" max="100000" value={offset} onChange={e=>setOffset(e.target.value)}/></label><button type="button" disabled={busy} onClick={()=>void run(()=>request<unknown>(base,token,tenantQueryPath(tenant,'advanced-operations/'+resource,{offset})))}>List operations</button>
 <label>Operation<select disabled={busy} value={action} onChange={e=>{setAction(Number(e.target.value));setValues({})}}>{actions.map((x,i)=><option key={x.label} value={i}>{x.label}</option>)}</select></label>
 {config.fields.map(f=><label key={f}>{f}<input disabled={busy} type={(f.endsWith('On')||f==='periodStart'||f==='dueDate')?'date':'text'} value={values[f]||''} onChange={e=>setValues(v=>({...v,[f]:e.target.value}))}/></label>)}
 <button type="button" disabled={busy} onClick={()=>void run(save)}>Save operation</button>{error&&<p role="alert">{error}</p>}{busy&&<p role="status">Working…</p>}{result!==null&&<pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(result,null,2)}</pre>}</div>
}
