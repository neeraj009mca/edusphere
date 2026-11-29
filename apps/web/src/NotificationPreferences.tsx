import React,{useEffect,useState} from 'react';
import {request,tenantPath} from '../../../packages/shared/api';
const channels=['EMAIL','SMS','PUSH'] as const;
type Channel=typeof channels[number];
type Preferences=Record<Channel,boolean>;
export function NotificationPreferences({base,token,tenant}:{base:string;token:string;tenant:string}){
 const [prefs,setPrefs]=useState<Preferences|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{const c=new AbortController();setPrefs(null);setError('');request<Preferences>(base,token,tenantPath(tenant,'notifications/preferences'),'GET',undefined,c.signal).then(v=>{if(!c.signal.aborted)setPrefs(v)}).catch(()=>{if(!c.signal.aborted)setError('Unable to load notification preferences')});return()=>c.abort()},[base,token,tenant,revision]);
 async function toggle(channel:Channel,enabled:boolean){setBusy(true);setError('');try{await request(base,token,tenantPath(tenant,'notifications/preferences')+'/'+channel,'PUT',{enabled});setRevision(n=>n+1)}catch{setError('Preference could not be saved. Refresh and try again.')}finally{setBusy(false)}}
 return <section><h2>Notification preferences</h2><p>Optional external channels are off by default. Saving a preference does not activate message delivery; contact verification and provider setup are still required.</p>{error&&<p role="alert">{error}</p>}{prefs?channels.map(c=><label key={c}><input type="checkbox" checked={prefs[c]} disabled={busy} onChange={e=>void toggle(c,e.target.checked)}/>{c}</label>):<p role="status">Preferences unavailable or loading.</p>}<button type="button" disabled={busy} onClick={()=>setRevision(n=>n+1)}>Refresh preferences</button></section>;
}
