import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {request,tenantPath,tenantQueryPath,display,SCHOOL_THEMES,type Row} from '../../packages/shared/api';
import {mobileModules,mobileActions,mobileActionRequest,type MobileField,type MobileAction,type MobileModule} from '../../packages/shared/mobileModules';
type Values=Record<string,string|string[]>;
type Props={base:string;token:string;tenant:string;role:string;accent:string;onSaved:()=>void};
const nice=(s:string)=>s.replace(/[-_]/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const isRow=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(isRow):[];
const named=(r:Row)=>String(r.name??r.display_name??r.student_name??r.applicant_name??r.visitor_name??r.title??r.topic??r.reference??r.code??r.filename??r.class_name??r.subject??r.id??r.school_id??'Record');
function Button({label,onPress,disabled=false,accent,secondary=false}:{label:string;onPress:()=>void;disabled?:boolean;accent:string;secondary?:boolean}){
 return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button,{backgroundColor:secondary?'#e8edf5':accent},disabled&&{opacity:.45}]}><Text style={[styles.buttonText,secondary&&{color:'#18253a'}]}>{label}</Text></Pressable>
}
function RecordList({value,label,accent}:{value:unknown;label:string;accent:string}){
 const [page,setPage]=useState(0),[search,setSearch]=useState('');const [expanded,setExpanded]=useState(false);
 useEffect(()=>{setPage(0);setSearch('');setExpanded(false)},[value]);
 if(value==null)return null;
 if(Array.isArray(value)){
  const list=value.filter(v=>!search.trim()||JSON.stringify(v).toLowerCase().includes(search.trim().toLowerCase())),current=Math.min(page,Math.max(0,Math.ceil(list.length/8)-1));
  return <View style={styles.card}><Text style={styles.heading}>{nice(label)} ({value.length})</Text><Button secondary accent={accent} label={expanded?'Hide records':'View records'} onPress={()=>setExpanded(v=>!v)}/>{expanded&&<><TextInput accessibilityLabel={'Search '+label} placeholder="Search loaded records" value={search} onChangeText={v=>{setSearch(v);setPage(0)}} style={styles.input}/>{list.slice(current*8,current*8+8).map((r,i)=><View key={i} style={styles.record}>{isRow(r)?Object.entries(r).map(([k,v])=><View key={k}><Text style={styles.caption}>{nice(k)}</Text><Text selectable style={styles.value}>{display(k,v)}</Text></View>):<Text selectable>{String(r)}</Text>}</View>)}{!list.length&&<Text>No matching records.</Text>}{list.length>8&&<View style={styles.row}><Button secondary accent={accent} label="Previous" disabled={current===0} onPress={()=>setPage(current-1)}/><Text>Page {current+1}</Text><Button secondary accent={accent} label="Next" disabled={(current+1)*8>=list.length} onPress={()=>setPage(current+1)}/></View>}</>}</View>
 }
 if(isRow(value))return <View style={styles.card}><Text style={styles.heading}>{nice(label)}</Text>{Object.entries(value).map(([k,v])=>Array.isArray(v)||isRow(v)?<RecordList key={k} label={k} value={v} accent={accent}/>:<View key={k}><Text style={styles.caption}>{nice(k)}</Text><Text selectable style={styles.value}>{display(k,v)}</Text></View>)}</View>;
 return <Text selectable>{String(value)}</Text>
}
function Field({field,value,onChange,options,accent,disabled}:{field:MobileField;value:string|string[]|undefined;onChange:(v:string|string[])=>void;options:Row[];accent:string;disabled:boolean}){
 const [open,setOpen]=useState(false),[search,setSearch]=useState(''),[page,setPage]=useState(0);
 const choices:Row[]=field.choices?.map(v=>({id:v,name:field.key==='accent'?SCHOOL_THEMES.find(t=>t.accent===v)?.name??v:v}))??options;
 const key=field.valueKey??'id',picked=Array.isArray(value)?value:value?[value]:[],available=choices.filter(r=>r[key]!=null);
 const filtered=available.filter(r=>named(r).toLowerCase().includes(search.toLowerCase())||String(r[key]).includes(search));
 const label=field.label??nice(field.key),selection=field.choices||field.source||field.local;
 return <View style={styles.field}><Text style={styles.caption}>{label}{field.optional?' (optional)':' *'}</Text>{selection?<><Button secondary accent={accent} disabled={disabled} label={picked.length?picked.map(id=>named(available.find(r=>String(r[key])===id)??{id})).join(', '):'Select '+label} onPress={()=>{setOpen(v=>!v);setSearch('');setPage(0)}}/>{open&&<View style={styles.picker}><TextInput accessibilityLabel={'Search '+label} value={search} onChangeText={v=>{setSearch(v);setPage(0)}} placeholder="Search options" style={styles.input}/>{field.optional&&<Button secondary accent={accent} label="Clear selection" onPress={()=>{onChange('');setOpen(false)}}/>}{filtered.slice(page*8,page*8+8).map((r,i)=>{const id=String(r[key]),checked=picked.includes(id);return <Button key={id+':'+i} secondary={!checked} accent={accent} disabled={disabled} label={named(r)+(field.choices?'':' · '+id.slice(0,8))+(checked?' ✓':'')} onPress={()=>{if(field.type==='multi'){onChange(checked?picked.filter(v=>v!==id):[...picked,id]);}else{onChange(id);setOpen(false)}}}/>})}{!filtered.length&&<Text>No available records. Refresh or create the required record first.</Text>}{filtered.length>8&&<View style={styles.row}><Button secondary accent={accent} label="Previous" disabled={page===0} onPress={()=>setPage(p=>p-1)}/><Button secondary accent={accent} label="Next" disabled={(page+1)*8>=filtered.length} onPress={()=>setPage(p=>p+1)}/></View>}<Button secondary accent={accent} label="Done" onPress={()=>setOpen(false)}/></View>}</>:<TextInput accessibilityLabel={label} editable={!disabled} value={typeof value==='string'?value:''} onChangeText={onChange} autoCapitalize="none" multiline={['body','details','reason','prompt','answer','instructions','memo','note','rows'].includes(field.key)} keyboardType={field.type==='money'?'decimal-pad':field.type==='number'?'number-pad':'default'} placeholder={/^(day|.*On|dueDate|asOf|through|from|to|periodStart)$/.test(field.key)?'YYYY-MM-DD':label} style={styles.input}/>}</View>
}
function ModuleScreen({module,base,token,tenant,role,accent,onSaved,onBack}:{module:MobileModule;onBack:()=>void}&Props){
 const [data,setData]=useState<unknown>(),[query,setQuery]=useState<Values>({}),[applied,setApplied]=useState<Record<string,string>>({}),[values,setValues]=useState<Values>({}),[index,setIndex]=useState(-1),[refs,setRefs]=useState<Record<string,Row[]>>({}),[result,setResult]=useState<unknown>(),[preview,setPreview]=useState<{body:Row;digest:string;response:Row;id:string}|null>(null),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[refLoading,setRefLoading]=useState(false),[error,setError]=useState(''),[refError,setRefError]=useState(''),[message,setMessage]=useState(''),[rev,setRev]=useState(0);
 const pending=useRef<AbortController|null>(null),id=useRef('');
 const actions=mobileActions(module,role),a=actions[index];
 useEffect(()=>{const c=new AbortController();setLoading(true);setError('');if(!module.read){setLoading(false);return}request<unknown>(base,token,tenantQueryPath(tenant,module.read,applied),'GET',undefined,c.signal).then(v=>{if(!c.signal.aborted)setData(v)}).catch(e=>{if(!c.signal.aborted){setData(undefined);setError(String(e))}}).finally(()=>{if(!c.signal.aborted)setLoading(false)});return()=>c.abort()},[base,token,tenant,module,applied,rev]);
 useEffect(()=>{const c=new AbortController();setRefs({});setRefError('');const sources=[...new Set(a?.fields.flatMap(f=>f.source?[f.source]:[])??[])];setRefLoading(!!sources.length);Promise.all(sources.map(async source=>[source,rows(await request(base,token,tenantPath(tenant,source),'GET',undefined,c.signal))] as const)).then(entries=>{if(!c.signal.aborted)setRefs(Object.fromEntries(entries))}).catch(e=>{if(!c.signal.aborted)setRefError('Reference records unavailable: '+String(e))}).finally(()=>{if(!c.signal.aborted)setRefLoading(false)});return()=>c.abort()},[base,token,tenant,a,rev]);
 useEffect(()=>()=>pending.current?.abort(),[]);
 function options(f:MobileField){let list=f.source?refs[f.source]??[]:f.local==='$rows'?rows(data):f.local&&isRow(data)?rows(data[f.local]):[];if(f.key==='teacherSubject')list=list.filter(r=>r.role==='TEACHER'&&r.active);return list}
 function change(k:string,v:string|string[]){setValues(old=>({...old,[k]:v}));id.current='';setPreview(null);setResult(undefined);setMessage('')}
 function selectAction(i:number){setIndex(i);setValues({});setResult(undefined);setPreview(null);setReason('');setMessage('');setRefError('');id.current='';setError('')}
 function confirm(label:string,fn:()=>void){Alert.alert('Confirm action',label,[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:fn}])}
 async function run(commit=false){
  if(!a||pending.current||loading||refLoading||refError||commit&&!preview)return;
  const c=new AbortController();pending.current=c;setBusy(true);setError('');setMessage('');
  try{
   if(!id.current)id.current=Crypto.randomUUID();
   const req=mobileActionRequest(tenant,role,module,a,values,id.current);
   if(commit&&preview&&a.preview){
    const body={...preview.body,digest:preview.digest,...(a.preview.confirmed===undefined?{}:{confirmed:a.preview.confirmed}),...(a.preview.uuid?{requestId:preview.id,reason:reason.trim()}: {})};
    await request(base,token,tenantPath(tenant,a.preview.commit),'POST',body,c.signal);
    if(!c.signal.aborted){setMessage('Reviewed batch committed.');setPreview(null);setValues({});setReason('');id.current='';setRev(n=>n+1);onSaved()}
   }else{
    const v=await request<unknown>(base,token,req.path,req.method,req.body,c.signal);if(c.signal.aborted)return;
    if(a.preview){if(isRow(v)&&v.valid===false){setResult(v);setPreview(null);throw new Error('Preview contains validation errors');}if(isRow(v)&&v.replayed===true){setMessage('This batch is already committed.');setPreview(null);setRev(n=>n+1);return}if(!isRow(v)||typeof v.digest!=='string'||!req.body)throw new Error('Invalid preview response');setPreview({body:req.body,digest:v.digest,response:v,id:id.current});}
    else if(req.method==='GET')setResult(v);
    else{setMessage('Saved successfully.');setValues({});id.current='';setRev(n=>n+1);onSaved()}
   }
  }catch(e){if(!c.signal.aborted)setError(String(e)+' — Check existing records before retrying.')}
  finally{if(pending.current===c)pending.current=null;if(!c.signal.aborted)setBusy(false)}
 }
 const working=busy||loading||refLoading;
 return <View><Button secondary accent={accent} label="‹ All modules" disabled={busy} onPress={onBack}/><Text style={styles.title}>{module.label}</Text>{module.description&&<Text style={styles.value}>{module.description}</Text>}{error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}{message&&<Text accessibilityRole="alert" style={styles.success}>{message}</Text>}{loading&&<ActivityIndicator color={accent}/>}
 {module.query&&<View style={styles.card}><Text style={styles.heading}>Filters</Text>{module.query.map(f=><Field key={f.key} field={f} value={query[f.key]} options={options(f)} disabled={working} accent={accent} onChange={v=>setQuery(q=>({...q,[f.key]:v}))}/>)}<Button accent={accent} label="Apply filters" disabled={working} onPress={()=>{selectAction(-1);setApplied(Object.fromEntries(Object.entries(query).filter(([,v])=>typeof v==='string'&&v.trim()).map(([k,v])=>[k,String(v)])));}}/></View>}
 {module.read&&<Button secondary accent={accent} label="Refresh records" disabled={working} onPress={()=>setRev(n=>n+1)}/>}
 {!!actions.length&&<View style={styles.card}><Text style={styles.heading}>Actions</Text>{actions.map((act,i)=><Button key={act.name} accent={accent} secondary={index!==i} label={act.name} disabled={busy} onPress={()=>selectAction(i)}/>)}</View>}
 {a&&<View style={styles.card}><Text style={styles.heading}>{a.name}</Text>{refLoading&&<ActivityIndicator color={accent}/>}
 {refError&&<Text style={styles.error}>{refError}</Text>}
 {a.fields.map(f=><Field key={a.name+':'+f.key} field={f} value={values[f.key]} options={options(f)} disabled={working} accent={accent} onChange={v=>change(f.key,v)}/>)}
 <Button accent={accent} label={a.preview?'Preview':a.method==='GET'?'View result':'Review and save'} disabled={working||!!refError} onPress={()=>a.preview||a.method==='GET'?void run():confirm(a.confirm??'Save this record?',()=>void run())}/>
 {preview&&<View><Text style={styles.heading}>Reviewed batch preview</Text><RecordList label="Preview" value={preview.response} accent={accent}/>{a.preview?.uuid&&<TextInput accessibilityLabel="Promotion reason" placeholder="Reason for promotion" value={reason} editable={!busy} onChangeText={setReason} style={styles.input}/>}<Button accent={accent} label="Confirm reviewed batch" disabled={working||!!a.preview?.uuid&&!reason.trim()} onPress={()=>confirm(a.preview!.label,()=>void run(true))}/></View>}
 {result!=null&&<RecordList label="Result" value={result} accent={accent}/>}</View>}
 {data!=null&&<RecordList label="Records" value={data} accent={accent}/>}</View>
}
export function MobileWorkspace(props:Props){
 const [selected,setSelected]=useState(''),[search,setSearch]=useState(''),[group,setGroup]=useState('');const modules=mobileModules(props.role),module=modules.find(m=>m.key===selected);
 if(module)return <ModuleScreen key={module.key} {...props} module={module} onBack={()=>setSelected('')}/>;
 const groups=[...new Set(modules.map(m=>m.group))],filtered=modules.filter(m=>(!group||m.group===group)&&(!search.trim()||(m.label+' '+m.group).toLowerCase().includes(search.trim().toLowerCase())));
 return <View><Text style={styles.title}>School workspace</Text><Text style={styles.value}>{props.role} · {modules.length} native modules</Text><TextInput accessibilityLabel="Search modules" placeholder="Search modules…" value={search} onChangeText={setSearch} style={styles.input}/><View style={styles.wrap}>{['',...groups].map(g=><Button key={g} accent={props.accent} secondary={group!==g} label={g||'All'} onPress={()=>setGroup(g)}/>)}</View>{groups.map(g=>{const list=filtered.filter(m=>m.group===g);return list.length?<View key={g} style={styles.card}><Text style={styles.heading}>{g}</Text>{list.map(m=><Button key={m.key} accent={props.accent} secondary label={m.label+' ›'} onPress={()=>setSelected(m.key)}/>)}</View>:null})}{!filtered.length&&<Text>No matching modules.</Text>}</View>
}
const styles=StyleSheet.create({title:{fontSize:23,fontWeight:'700',color:'#18253a',marginVertical:12},heading:{fontSize:17,fontWeight:'700',color:'#18253a',marginBottom:8},caption:{fontSize:12,fontWeight:'600',color:'#52647a',marginTop:5},value:{fontSize:14,color:'#18253a',marginBottom:4},button:{padding:12,borderRadius:9,marginVertical:3},buttonText:{fontWeight:'600',color:'white',fontSize:14},card:{backgroundColor:'white',borderRadius:12,borderColor:'#dce4ef',borderWidth:1,padding:12,marginVertical:7},input:{backgroundColor:'white',borderColor:'#aab9cd',borderWidth:1,borderRadius:8,padding:11,marginVertical:5,color:'#18253a'},field:{marginVertical:5},picker:{backgroundColor:'#f3f6fb',padding:8,borderRadius:8},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap'},wrap:{flexDirection:'row',flexWrap:'wrap',gap:6},record:{borderBottomWidth:1,borderColor:'#dce4ef',paddingVertical:8},error:{color:'#942c27',marginVertical:8},success:{color:'#166534',marginVertical:8}});
