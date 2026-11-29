import React,{useEffect,useRef,useState} from 'react';
import {View,Text,TextInput,Pressable,StyleSheet} from 'react-native';
import {display,publishTeacherHomework,recordTeacherFeedback,teacherHomeworkPayload,type Row} from '../../packages/shared/api';

type Props={accent?:string;base:string;token:string;tenant:string;mode:'publish'|'feedback';portal:Row;disabled:boolean;onSaved:()=>void};
const rows=(value:unknown):Row[]=>Array.isArray(value)?value as Row[]:[];
export function TeacherHomework({accent='#3155a6',base,token,tenant,mode,portal,disabled,onSaved}:Props){
 const [selected,setSelected]=useState(''),[title,setTitle]=useState(''),[body,setBody]=useState(''),[dueDate,setDueDate]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{active.current?.abort()},[]);
 const options=mode==='publish'?rows(portal.classes):rows(portal.homework_submissions).filter(row=>row.feedback==null);
 const chosen=options.find(row=>typeof row.id==='string'&&row.id===selected);
 const blocked=disabled||busy||uncertain;
 let valid=false;
 if(chosen){try{if(mode==='publish')teacherHomeworkPayload(selected,title,body,dueDate);else if(!body.trim()||body.trim().length>4000)throw new Error('Invalid feedback');valid=true}catch{}}
 async function save(){
  if(portal.role!=='TEACHER'||!valid||blocked||active.current||!chosen)return;
  const c=new AbortController();active.current=c;setBusy(true);setError('');
  try{
   if(mode==='publish')await publishTeacherHomework(base,token,tenant,selected,title,body,dueDate,c.signal);
   else await recordTeacherFeedback(base,token,tenant,selected,body,c.signal);
   if(!c.signal.aborted){setSelected('');setTitle('');setBody('');setDueDate('');onSaved()}
  }catch(e){
   if(!c.signal.aborted){setError(String(e)+' — Refresh and check the existing records before attempting again.');setUncertain(true)}
  }finally{
   if(active.current===c)active.current=null;
   if(!c.signal.aborted)setBusy(false)
  }
 }
 return <View style={styles.card}>
  <Text style={styles.heading}>{mode==='publish'?'Publish homework':'Record homework feedback'}</Text>
  <Text>{mode==='publish'?'Choose an assigned class. Homework is published immediately.':'Choose an unreviewed submission. Feedback cannot be edited after saving.'}</Text>
  {options.length===0?<Text>{mode==='publish'?'No assigned classes.':'No pending submissions.'}</Text>:null}
  {options.filter(row=>typeof row.id==='string').map(row=><Pressable key={String(row.id)} accessibilityRole="radio" accessibilityState={{checked:selected===row.id,disabled:blocked}} disabled={blocked} style={[styles.choice,selected===row.id&&[styles.selected,{borderColor:accent}]]} onPress={()=>{if(selected!==row.id&&mode==='feedback')setBody('');setSelected(String(row.id));setError('')}}><Text style={styles.choiceText}>{mode==='publish'?display('name',row.name)+' • '+display('academic_year',row.academic_year):'Student '+display('student_id',row.student_id)+' • Submission '+display('id',row.id)}</Text></Pressable>)}
  {chosen?<View>
   {mode==='publish'?<>
    <Text>Title</Text><TextInput accessibilityLabel="Homework title" editable={!blocked} maxLength={150} value={title} onChangeText={setTitle} style={styles.input}/>
    <Text>Due date (YYYY-MM-DD)</Text><TextInput accessibilityLabel="Homework due date" editable={!blocked} maxLength={10} placeholder="YYYY-MM-DD" value={dueDate} onChangeText={setDueDate} style={styles.input}/>
   </>:<Text>Submission: {display('body',chosen.body)}</Text>}
   <Text>{mode==='publish'?'Instructions':'Feedback'}</Text><TextInput accessibilityLabel={mode==='publish'?'Homework instructions':'Homework feedback'} editable={!blocked} multiline maxLength={4000} value={body} onChangeText={setBody} style={styles.input}/>
   <Pressable accessibilityRole="button" accessibilityState={{disabled:blocked||!valid}} disabled={blocked||!valid} style={[styles.button,{backgroundColor:accent},(blocked||!valid)&&styles.inactive]} onPress={()=>void save()}><Text style={styles.buttonText}>{busy?'Saving…':mode==='publish'?'Publish homework':'Save feedback'}</Text></Pressable>
  </View>:null}
  {error?<Text accessibilityRole="alert" style={styles.error}>{error}</Text>:null}
 </View>
}
const styles=StyleSheet.create({card:{backgroundColor:'white',borderRadius:16,padding:18,marginVertical:8},heading:{fontSize:19,fontWeight:'600',marginBottom:10},choice:{borderWidth:1,borderColor:'#a5b8bf',borderRadius:8,padding:10,marginVertical:4},selected:{backgroundColor:'#eeecff',borderColor:'#5145cd'},choiceText:{color:'#28245a'},input:{borderWidth:1,borderColor:'#a5b8bf',borderRadius:6,padding:10,marginVertical:6},button:{backgroundColor:'#5145cd',padding:12,borderRadius:12,marginVertical:8},inactive:{opacity:.5},buttonText:{color:'white',fontWeight:'600'},error:{color:'#812519',marginTop:8}});
