import React,{useEffect,useState,useRef} from 'react';
import {request,tenantPath,readableAccent,type SchoolAppearance} from '../../../packages/shared/api';
type Props={base:string;token:string;tenant:string;schools:SchoolAppearance[];onSaved:()=>void};
const palette=['#3155a6','#0b766e','#6d439c','#a13d4e','#9a5519','#34465b'];
export function AppearanceSettings({base,token,tenant,schools,onSaved}:Props){
 const [id,setId]=useState(''),[draft,setDraft]=useState<SchoolAppearance|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 const pending=useRef<AbortController|null>(null);useEffect(()=>()=>pending.current?.abort(),[]);
 useEffect(()=>{const choice=schools.find(s=>s.school_id===id)??schools[0];setId(choice?.school_id??'');setDraft(choice?{...choice}:null)},[schools,id]);
 function update<K extends keyof SchoolAppearance>(key:K,value:SchoolAppearance[K]){setSaved(false);setDraft(d=>d?{...d,[key]:value}:d)}
 async function save(e:React.FormEvent){e.preventDefault();if(!draft||pending.current)return;const c=new AbortController();pending.current=c;setBusy(true);setError('');setSaved(false);try{
  await request(base,token,tenantPath(tenant,'appearance/'+draft.school_id),'PUT',{displayName:draft.display_name,accent:draft.accent,motto:draft.motto,initials:draft.initials,defaultTheme:draft.default_theme,density:draft.density},c.signal);
  if(!c.signal.aborted){setSaved(true);onSaved()}
 }catch(e){if(!c.signal.aborted)setError(String(e))}finally{if(pending.current===c)pending.current=null;if(!c.signal.aborted)setBusy(false)}}
 return <section className="appearance-panel"><div className="section-head"><div><p className="eyebrow">School identity</p><h2>Customize your school workspace</h2><p className="muted">Design settings are shared with authorized school users. They do not change permissions or filter records.</p></div></div>
 {schools.length===0?<p className="empty">Create a school before customizing its workspace.</p>:<><label>School<select value={id} disabled={busy} onChange={e=>{setSaved(false);setError('');setId(e.target.value)}}>{schools.map(s=><option value={s.school_id} key={s.school_id}>{s.display_name}</option>)}</select></label>
 {draft&&<div className="appearance-grid"><form onSubmit={save}><div className="form-grid">
 <label>School display name<input required maxLength={150} value={draft.display_name} disabled={busy} onChange={e=>update('display_name',e.target.value)}/></label>
 <label>Brand initials<input required maxLength={4} pattern="[A-Z0-9]{1,4}" value={draft.initials} disabled={busy} onChange={e=>update('initials',e.target.value.toUpperCase())}/></label>
 <label className="full-field">School motto<input required maxLength={120} value={draft.motto} disabled={busy} onChange={e=>update('motto',e.target.value)}/></label>
 <label>Brand color<input type="color" value={draft.accent} disabled={busy} onChange={e=>update('accent',e.target.value)}/></label>
 <div className="swatch-field"><span>Color palette</span><div className="swatches">{palette.map(color=><button type="button" aria-label={'Use color '+color} aria-pressed={draft.accent===color} key={color} disabled={busy} style={{background:color}} onClick={()=>update('accent',color)}/>)}</div></div>
 <label>Default theme<select value={draft.default_theme} disabled={busy} onChange={e=>update('default_theme',e.target.value as SchoolAppearance['default_theme'])}><option value="LIGHT">Light</option><option value="DARK">Dark (web)</option></select></label>
 <label>Layout density<select value={draft.density} disabled={busy} onChange={e=>update('density',e.target.value as SchoolAppearance['density'])}><option value="COMFORTABLE">Comfortable</option><option value="COMPACT">Compact</option></select></label>
 </div><button disabled={busy}>{busy?'Saving…':'Save appearance'}</button>{error&&<p role="alert" className="error">{error}</p>}{saved&&<p role="status" className="success">School appearance saved.</p>}</form>
 <div className={'appearance-preview '+(draft.default_theme==='DARK'?'preview-dark':'')}><p className="eyebrow">Live preview</p><div className="preview-brand"><span className="logo-mark" style={{background:readableAccent(draft.accent)}}>{draft.initials||'E'}</span><div><strong>{draft.display_name||'School name'}</strong><small>{draft.motto}</small></div></div><div className="preview-card"><span>School dashboard</span><strong>Overview</strong><div className="preview-lines"><i/><i/><i/></div><span className="preview-button" style={{background:readableAccent(draft.accent)}}>Primary action</span></div><p className="muted">Text contrast is adjusted automatically. The school selection affects appearance only.</p></div>
 </div>}</>}
 </section>
}
