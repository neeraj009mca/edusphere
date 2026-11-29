import React,{useEffect,useState} from 'react';
import {View,Text,Switch,Pressable} from 'react-native';
import {request,tenantPath} from '../../packages/shared/api';
const channels=['EMAIL','SMS','PUSH'] as const;
type Channel=typeof channels[number];
type Preferences=Record<Channel,boolean>;
export function NotificationPreferences({base,token,tenant}:{base:string;token:string;tenant:string}){
 const [prefs,setPrefs]=useState<Preferences|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{const c=new AbortController();setPrefs(null);setError('');request<Preferences>(base,token,tenantPath(tenant,'notifications/preferences'),'GET',undefined,c.signal).then(v=>{if(!c.signal.aborted)setPrefs(v)}).catch(()=>{if(!c.signal.aborted)setError('Unable to load notification preferences')});return()=>c.abort()},[base,token,tenant,revision]);
 async function toggle(channel:Channel,enabled:boolean){setBusy(true);setError('');try{await request(base,token,tenantPath(tenant,'notifications/preferences')+'/'+channel,'PUT',{enabled});setRevision(n=>n+1)}catch{setError('Preference could not be saved. Refresh and try again.')}finally{setBusy(false)}}
 return <View style={{backgroundColor:'white',borderRadius:13,padding:17,borderColor:'#dde4ee',borderWidth:1,marginVertical:8}}><Text style={{fontSize:18,fontWeight:'600',marginBottom:6}} accessibilityRole="header">Notification preferences</Text><Text>Optional channels are off by default. Delivery is not yet enabled.</Text>{error?<Text accessibilityRole="alert">{error}</Text>:null}{prefs?channels.map(c=><View key={c} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:7}}><Text>{c}</Text><Switch accessibilityLabel={c+' notification preference'} value={prefs[c]} disabled={busy} onValueChange={v=>void toggle(c,v)}/></View>):<Text>Preferences unavailable or loading.</Text>}<Pressable accessibilityRole="button" disabled={busy} onPress={()=>setRevision(n=>n+1)}><Text>Refresh preferences</Text></Pressable></View>;
}
