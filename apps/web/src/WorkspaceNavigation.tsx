import React,{useState} from 'react';
export const pageLabel=(key:string)=>({
 'front-office':'Front office & admissions CRM','fee-billing':'Monthly fee billing','school-engagement':'School calendar & family services','school-branding':'School appearance','student-access':'Student access','teacher-classes':'Teacher assignments','notification-read':'Mark notification read','platform-metrics':'Platform overview','platform-create':'Create tenant','platform-status':'Tenant status','platform-plans':'Subscription plans','platform-assign-plan':'Assign plan','release-controls':'Release controls','publish':'Publish exam','edit-student':'Edit student','import-preview':'Preview import','import-commit':'Commit import','homework-submit':'Submit homework','homework-feedback':'Homework feedback','consent-withdraw':'Withdraw consent','return-loan':'Return loan','privacy-status':'Privacy status','transport-close':'Close transport allocation','hostel-close':'Close hostel allocation','payroll-approve':'Approve payroll','payroll-paid':'Mark payroll paid'
} as Record<string,string>)[key]??key.replace(/[-_]/g,' ').replace(/^./,c=>c.toUpperCase());
const glyphs:Record<string,string>={'Workspace':'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','Organization':'M3 21h18M5 21V7l7-4 7 4v14M9 10h1m4 0h1m-6 4h1m4 0h1','Students & learning':'M2 8l10-5 10 5-10 5z M6 10v7c4 3 8 3 12 0v-7','Finance':'M3 6h18v12H3z M7 12h.01M17 12h.01 M12 9v6m-2-5h4','Resources':'M4 3h7v18H4z M13 3h7v18h-7z','Transport & hostel':'M4 5h16v12H4z M4 11h16 M7 17v3m10-3v3 M8 14h.01m8 0h.01','Payroll':'M5 3h14v18l-3-2-4 2-4-2-3 2z M8 8h8m-8 4h8m-8 4h5','Governance':'M12 3l8 3v6c0 5-3 8-8 10-5-2-8-5-8-10V6z M9 12l2 2 4-4','Platform':'M4 4h16v6H4z M4 14h16v6H4z M7 7h.01M7 17h.01'};
export function GroupIcon({name}:{name:string}){return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name]??glyphs.Workspace}/></svg>}
export type NavigationGroup={name:string;items:string[]};
export function WorkspaceNavigation({groups,allowed,page,busy,searchRef,onSelect}:{groups:NavigationGroup[];allowed:string[];page:string;busy:boolean;searchRef?:React.Ref<HTMLInputElement>;onSelect:(page:string)=>void}){
 const [query,setQuery]=useState(''),[expanded,setExpanded]=useState<Record<string,boolean>>({});
 const q=query.trim().toLowerCase();
 const results=groups.map(group=>({...group,items:group.items.filter(key=>allowed.includes(key)&&(!q||pageLabel(key).toLowerCase().includes(q)||key.includes(q)||group.name.toLowerCase().includes(q)))})).filter(group=>group.items.length>0);
 return <>
  <label className="nav-search"><span>Find a module</span><input ref={searchRef} type="text" aria-keyshortcuts="Control+K Meta+K" placeholder="Search modules…" value={query}
   onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&q&&!busy&&results.flatMap(group=>group.items).length===1){onSelect(results[0].items[0]);setQuery('');}if(e.key==='Escape'&&query){e.stopPropagation();setQuery('');}}}/></label>
  <nav aria-label="Main navigation">
   {results.map(g=>{
    const open=!!q||(expanded[g.name]??(g.name==='Workspace'||g.items.includes(page)));
    const id='nav-'+g.name.toLowerCase().replace(/[^a-z]+/g,'-');
    return <div className="nav-group" key={g.name}>
     <button type="button" className="group-toggle" aria-expanded={open} aria-controls={id} disabled={!!q} onClick={()=>setExpanded(prev=>({...prev,[g.name]:!open}))}><GroupIcon name={g.name}/><span>{g.name}</span><span aria-hidden="true" className="chevron">{open?'−':'+'}</span></button>
     <div className="group-items" id={id} hidden={!open}>
      {g.items.map(key=><button key={key} type="button" disabled={busy} aria-current={page===key?'page':undefined} className={page===key?'selected':''} onClick={()=>{setQuery('');onSelect(key)}}>{pageLabel(key)}</button>)}
     </div>
    </div>;
   })}
   {!results.length&&q&&<p className="nav-empty" role="status">No matching modules</p>}
  </nav>
 </>;
}
