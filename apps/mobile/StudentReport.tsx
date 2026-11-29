import React,{useEffect,useRef,useState} from 'react';
import {View,Text,TextInput,Pressable,StyleSheet} from 'react-native';
import {request,studentReportPath,type AccessibleReport,type Row} from '../../packages/shared/api';
export function StudentReport({accent='#3155a6',base,token,tenant,children}:{accent?:string;base:string;token:string;tenant:string;children:Row[]}){
 const [student,setStudent]=useState(children.length===1?String(children[0].id):''),[year,setYear]=useState(''),[report,setReport]=useState<AccessibleReport|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const active=useRef<AbortController|null>(null);useEffect(()=>()=>active.current?.abort(),[]);
 const allowed=children.some(row=>row.id===student);
 async function load(){
  if(!allowed||active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError('');setReport(null);
  try{const value=await request<AccessibleReport>(base,token,studentReportPath(tenant,student,year,'json'),'GET',undefined,c.signal);if(!c.signal.aborted)setReport(value)}
  catch(e){if(!c.signal.aborted)setError(String(e))}finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false)}
 }
 return <View style={styles.card}><Text accessibilityRole="header" style={styles.heading}>Accessible report card</Text><Text>Choose a linked student and enter the academic year label.</Text>
 {children.map(row=><Pressable key={String(row.id)} disabled={busy} accessibilityRole="radio" accessibilityState={{checked:student===row.id,disabled:busy}} onPress={()=>{setStudent(String(row.id));setReport(null);setError('')}} style={[styles.choice,student===row.id&&[styles.selected,{borderColor:accent}]]}><Text>{String(row.name)}</Text></Pressable>)}
 <TextInput accessibilityLabel="Academic year label" editable={!busy} placeholder="e.g. 2026-27" maxLength={30} value={year} onChangeText={v=>{setYear(v);setReport(null);setError('')}} style={styles.input}/>
 <Pressable accessibilityRole="button" accessibilityState={{disabled:busy||!allowed||!year.trim()}} disabled={busy||!allowed||!year.trim()} onPress={()=>void load()} style={[styles.button,{backgroundColor:accent},(busy||!allowed||!year.trim())&&{opacity:.5}]}><Text style={styles.buttonText}>{busy?'Loading…':'View published report'}</Text></Pressable>
 {error?<Text accessibilityRole="alert">{error}</Text>:null}{report&&allowed?<View><Text accessibilityRole="header" style={styles.heading}>{report.title}</Text>{report.lines.map((line,i)=><Text key={i} selectable>{line}</Text>)}</View>:null}</View>
}
const styles=StyleSheet.create({card:{backgroundColor:'white',borderRadius:16,padding:18,marginVertical:8},heading:{fontSize:19,fontWeight:'600',marginBottom:8},choice:{borderWidth:1,borderColor:'#a5b8bf',borderRadius:8,padding:10,marginVertical:4},selected:{backgroundColor:'#eeecff',borderColor:'#5145cd'},input:{borderWidth:1,borderColor:'#a5b8bf',borderRadius:6,padding:10,marginVertical:6},button:{backgroundColor:'#5145cd',padding:12,borderRadius:12,marginVertical:8},buttonText:{color:'white',fontWeight:'600'}});
