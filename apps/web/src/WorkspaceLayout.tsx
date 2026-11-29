import React,{useEffect,useRef,useState,type ReactNode} from 'react';
import {type Membership,type SchoolAppearance,workspaceTheme} from '../../../packages/shared/api';
import {WorkspaceNavigation,pageLabel,type NavigationGroup} from './WorkspaceNavigation';

const mobile='(max-width: 850px)';
const roleLabels:Record<string,string>={ADMIN:'Administrator',TEACHER:'Teacher',PARENT:'Parent',STUDENT:'Student'};
const descriptions:Record<string,string>={
 'student-lifecycle':'Preview class promotions and record student document review decisions.',
 'ai-assistant':'Generate role-appropriate guidance and reports using an approved AI provider.',
 'operations-assistant':'Ask about dashboard totals or find school workflows.',
 dashboard:'An overview of enrollment, attendance and school finances.',
 portal:'Your school activity, assignments and updates.',
 'school-branding':'Set your school’s colors, identity and display preferences.',
 students:'Find student records and manage enrollment.',
 staff:'Find staff records and manage your team.',
 attendance:'Review and record daily student attendance.',
 invoices:'Review balances and manage student fee invoices.',
 audit:'Review changes recorded across your organization.'
};
export function WorkspaceIcon({name,size=19}:{name:'menu'|'search'|'sun'|'moon'|'logout'|'building'|'arrow'|'refresh';size?:number}){
 const paths={menu:'M4 5h16v14H4z M9 5v14',search:'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM16 16l4 4',sun:'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4M16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0Z',moon:'M20.2 15.5A8 8 0 0 1 8.5 3.8 8.3 8.3 0 1 0 20.2 15.5Z',logout:'M11 4H5v16h6m2-12 4 4-4 4m-4-4h12',building:'M3 21h18M5 21V8l7-5 7 5v13m-9 0v-6h4v6M9 10h1m4 0h1',arrow:'M4 12h15m-6-6 6 6-6 6',refresh:'M20 7v5h-5M4 17v-5h5m-4-2a7 7 0 0 1 12-4l3 3M4 15l3 3a7 7 0 0 0 12-4'};
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

type Props={
 groups:NavigationGroup[]; nav:string[]; page:string; busy:boolean; members:Membership[]; tenant:string;
 platform:boolean; operator:boolean; dark:boolean; brands:SchoolAppearance[]; brand?:SchoolAppearance;
 onNavigate:(page:string)=>void; onTenant:(id:string)=>void; onBrand:(id:string)=>void;
 onMode:()=>void; onPlatform:()=>void; onSignOut:()=>void; children:ReactNode;
};
export function WorkspaceLayout({groups,nav,page,busy,members,tenant,platform,operator,dark,brands,brand,onNavigate,onTenant,onBrand,onMode,onPlatform,onSignOut,children}:Props){
 const [menu,setMenu]=useState(()=>!window.matchMedia(mobile).matches);
 const heading=useRef<HTMLHeadingElement>(null),menuButton=useRef<HTMLButtonElement>(null),search=useRef<HTMLInputElement>(null);
 const moveFocus=useRef(false);
 const membership=members.find(member=>member.id===tenant),theme=workspaceTheme(brand?.accent);
 const group=groups.find(item=>item.items.includes(page))?.name||'Workspace';
 const title=pageLabel(page);
 useEffect(()=>{
  const media=window.matchMedia(mobile);
  const resize=(event:MediaQueryListEvent)=>setMenu(!event.matches);
  media.addEventListener('change',resize);
  return()=>media.removeEventListener('change',resize);
 },[]);
 useEffect(()=>{
  const keydown=(event:KeyboardEvent)=>{
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
    event.preventDefault();setMenu(true);requestAnimationFrame(()=>search.current?.focus());
   }
  };
  window.addEventListener('keydown',keydown);
  return()=>window.removeEventListener('keydown',keydown);
 },[]);
 useEffect(()=>{if(moveFocus.current){heading.current?.focus();moveFocus.current=false;}},[page]);
 function navigate(next:string){
  if(busy)return;
  if(window.matchMedia(mobile).matches)setMenu(false);
  if(next===page)heading.current?.focus();else{moveFocus.current=true;onNavigate(next);}
 }
 const themeStyle={'--brand':theme.accent,'--palette-nav':theme.sidebar,'--palette-secondary':theme.secondary,'--palette-canvas':theme.canvas,'--palette-soft':theme.soft,'--palette-border':theme.border,'--palette-dark-canvas':theme.darkCanvas,'--palette-dark-paper':theme.darkPaper} as React.CSSProperties;
 return <div className={`shell enterprise-shell${menu?'':' collapsed'}`} data-density={brand?.density==='COMPACT'?'compact':'comfortable'} data-palette={theme.name} style={themeStyle}>
  <a className="skip-link" href="#workspace-content">Skip to main content</a>
  <div className="workspace-bar">
   <div className="workspace-context">
    <button ref={menuButton} type="button" className="secondary workspace-icon-button" aria-label="Menu" aria-expanded={menu} aria-controls="workspace-sidebar" onClick={()=>setMenu(value=>!value)}><WorkspaceIcon name="menu"/></button>
    <span className="workspace-context-icon"><WorkspaceIcon name="building"/></span>
    {platform?<strong className="workspace-platform-label">Platform administration</strong>:<select aria-label="School organization" disabled={busy} value={tenant} onChange={e=>onTenant(e.target.value)}>
     <option value="">Select organization</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
    </select>}
    {membership&&!platform&&<span className="workspace-role">{roleLabels[membership.role]||membership.role}</span>}
   </div>
   <div className="workspace-utilities">
    {operator&&<button type="button" className="secondary" disabled={busy} onClick={onPlatform}>{platform?'School view':'Operator view'}</button>}
    <button type="button" className="secondary workspace-icon-button" aria-label={dark?'Light mode':'Dark mode'} title={dark?'Light mode':'Dark mode'} aria-pressed={dark} onClick={onMode}><WorkspaceIcon name={dark?'sun':'moon'}/></button>
    <button type="button" className="secondary workspace-signout" disabled={busy} onClick={onSignOut}><WorkspaceIcon name="logout" size={16}/><span>Sign out</span></button>
   </div>
  </div>
  <aside id="workspace-sidebar" className="workspace-sidebar" aria-label="Workspace modules" hidden={!menu}
   onKeyDown={e=>{if(e.key==='Escape'&&window.matchMedia(mobile).matches){setMenu(false);menuButton.current?.focus();}}}>
   <div className="sidebar-brand"><span className="logo-mark">{brand?.initials||'E'}</span><div><strong>{brand?.display_name||'EduSphere'}</strong><small>{brand?.motto||'School management'}</small></div></div>
   <WorkspaceNavigation groups={groups} allowed={nav} page={page} busy={busy} searchRef={search} onSelect={navigate}/>
   <div className="sidebar-footer"><span className="status-dot"/> EduSphere workspace</div>
  </aside>
  <main id="workspace-content" tabIndex={-1}>
   <header className="workspace-heading">
    <div className="page-heading"><p className="eyebrow">{platform?'Platform':membership?.name||'School workspace'} <span aria-hidden="true">/</span> {group}</p>
     <h1 ref={heading} tabIndex={-1}>{title}</h1>
     {descriptions[page]&&<p className="page-description">{descriptions[page]}</p>}
    </div>
    {brands.length>0&&!platform&&<label className="workspace-brand-picker">Appearance preview
     <select aria-label="School branding (display only)" value={brand?.school_id||''} onChange={e=>onBrand(e.target.value)}>
      {brands.length!==1&&<option value="">Default branding</option>}
      {brands.map(row=><option key={row.school_id} value={row.school_id}>{row.display_name}</option>)}
     </select>
    </label>}
   </header>
   {children}
  </main>
 </div>;
}
