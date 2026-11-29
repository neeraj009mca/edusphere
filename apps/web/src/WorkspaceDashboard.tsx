import React from 'react';
import {display,type Row} from '../../../packages/shared/api';
import {attendancePercent} from '../../../packages/shared/view';
import {GroupIcon} from './WorkspaceNavigation';
import {WorkspaceIcon} from './WorkspaceLayout';

const metrics=[
 ['students','Active students','Students & learning','students'],
 ['staff','Staff members','Organization','staff'],
 ['schools','Schools','Organization','schools'],
 ['classes','Classes','Students & learning','classes'],
 ['outstanding_minor','Outstanding fees','Finance','invoices'],
 ['collected_minor','Collected fees','Finance','payments']
] as const;
const tasks=[
 ['students','Student directory','Find and manage enrollment records','Students & learning'],
 ['attendance','Record attendance','Mark daily attendance and review entries','Students & learning'],
 ['invoices','Fee invoices','Review balances and fee records','Finance'],
 ['homework','Publish homework','Create assignments for a class','Students & learning'],
 ['school-branding','School appearance','Set your school’s colors and identity','Organization'],
 ['release-controls','Advanced controls','Open reports and governance tools','Governance']
] as const;
const indiaDate=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short',year:'numeric'});
const number=new Intl.NumberFormat('en-IN');
function count(value:unknown){return typeof value==='number'&&Number.isFinite(value)?number.format(value):'—';}

export function WorkspaceDashboard({data,nav,school,onNavigate}:{data:Row;nav:string[];school:string;onNavigate:(page:string)=>void}){
 const rate=attendancePercent(Number(data.present_today),Number(data.marked_today));
 const collected=Number(data.collected_minor),outstanding=Number(data.outstanding_minor),total=collected+outstanding;
 const share=total>0?Math.round(collected/total*100):null;
 const quick=tasks.filter(([page])=>nav.includes(page));
 return <div className="workspace-dashboard">
  <div className="dashboard-hero workspace-hero">
   <div>
    <div className="workspace-hero-kicker"><WorkspaceIcon name="building" size={15}/> Administration workspace</div>
    <h2>{school}</h2>
    <p>Track enrollment, attendance and fee balances for your organization.</p>
   </div>
   <div className="workspace-hero-actions">
    <span className="workspace-hero-date">{indiaDate.format(new Date())} · IST</span>
    {nav.includes('students')&&<button className="workspace-hero-action" type="button" onClick={()=>onNavigate('students')}>Manage students <WorkspaceIcon name="arrow" size={16}/></button>}
   </div>
  </div>
  <div className="stats workspace-stats" aria-label="Organization totals">
   {metrics.map(([key,label,group,page],index)=><article className="stat-card" data-metric={index} key={key}>
    <div className="stat-top"><span>{label}</span><span className="metric-icon"><GroupIcon name={group}/></span></div>
    <strong>{index<4?count(data[key]):display(key,data[key])}</strong>
    {nav.includes(page)&&<button type="button" className="metric-link" aria-label={`View records for ${label.toLowerCase()}`} onClick={()=>onNavigate(page)}>View records <WorkspaceIcon name="arrow" size={14}/></button>}
   </article>)}
  </div>
  <div className="workspace-insights">
   <article className="workspace-insight">
    <div className="workspace-insight-heading"><div><h3>Attendance today</h3><p>Student attendance recorded today, India time</p></div><span className="chart-tag">Today</span></div>
    <div className="workspace-attendance">
     <div className="ring" style={{'--percent':`${rate??0}%`} as React.CSSProperties}><div><strong>{rate===null?'—':`${rate}%`}</strong><span>Present</span></div></div>
     <dl><div><dt>Present</dt><dd>{count(data.present_today)}</dd></div><div><dt>Total marked</dt><dd>{count(data.marked_today)}</dd></div></dl>
    </div>
    <p className="workspace-insight-note">{rate===null?'No attendance recorded today.':'The rate uses students with an attendance entry today.'}</p>
   </article>
   <article className="workspace-insight">
    <div className="workspace-insight-heading"><div><h3>Fee collection</h3><p>Payments recorded against issued invoices</p></div><span className="chart-tag">Ledger</span></div>
    <div className="workspace-fee-share"><strong>{share===null?'—':`${share}%`}</strong><span>of invoiced fees collected</span></div>
    <div className="workspace-progress" aria-hidden="true"><span style={{width:`${share??0}%`}}/></div>
    <dl className="workspace-fee-totals"><div><dt>Collected</dt><dd>{display('collected_minor',data.collected_minor)}</dd></div><div><dt>Outstanding</dt><dd>{display('outstanding_minor',data.outstanding_minor)}</dd></div></dl>
    {share===null&&<p className="workspace-insight-note">No fees invoiced yet.</p>}
   </article>
  </div>
  {quick.length>0&&<div className="quick-section workspace-quick"><div className="section-head"><h2>Quick actions</h2><p className="muted">Common school workflows</p></div>
   <div className="quick-grid">{quick.map(([page,title,description,group])=><button key={page} className="quick-action" type="button" onClick={()=>onNavigate(page)}><span className="metric-icon"><GroupIcon name={group}/></span><span><strong>{title}</strong><small>{description}</small></span><WorkspaceIcon name="arrow" size={16}/></button>)}</div>
  </div>}
 </div>;
}
