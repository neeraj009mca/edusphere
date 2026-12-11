// Copy into apps/web and run from that directory with Vite at localhost:5173.
import assert from 'node:assert/strict';
import {writeFile,rm} from 'node:fs/promises';
import {chromium} from 'playwright';

const tenant='12345678-1234-4234-8234-123456789abc', student='00000000-0000-4000-8000-000000000001';
const html='__assistant-records-check.html', harness='src/__assistant-records-check.tsx';
await writeFile(html,'<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/'+harness+'"></script></body></html>');
await writeFile(harness,`import React from 'react';import {createRoot} from 'react-dom/client';import {AiAssistant} from './AiAssistant';import './style.css';createRoot(document.getElementById('root')!).render(<AiAssistant base="" token="browser-fixture" tenant="${tenant}" admin={true}/>);`);
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.EDU_CHROMIUM_PATH?{executablePath:process.env.EDU_CHROMIUM_PATH}:{})});const page=await browser.newPage({viewport:{width:1100,height:900}});
 let enabled=false,queries=[],confirms=[],previews=0,denied=false;
 const row={id:student,name:'Synthetic student',admission_no:'S01',school_id:student,class_id:student,active:true};
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),url=new URL(req.url()),data=req.postDataJSON?.();let body;
  if(url.pathname.endsWith('/ai/capabilities'))body={enabled:true,topics:['overview','attendance'],provider:'fixture'};
  else if(url.pathname.endsWith('/ai/chat'))body={answer:'Existing aggregate report',sources:['dashboard'],provider:'fixture',inputTokens:1,outputTokens:1,estimatedUsd:null};
  else if(url.pathname.endsWith('/records/capabilities'))body={enabled,writesEnabled:true};
  else if(url.pathname.endsWith('/records/query')){
   queries.push(data);
   if(denied){await route.fulfill({status:403,contentType:'application/json',body:'{"error":"Access denied"}'});return;}
   body=data.tool==='search_students'?{rows:[row],limit:25,offset:data.arguments.offset,nextOffset:data.arguments.offset===0?25:null}:
    data.tool==='get_student_fees'?{rows:[{reference:'F01',amount:20000,paid:5000,due_date:'2026-12-11'}],limit:25,offset:0,nextOffset:null,totals:{amountMinor:20000,paidMinor:5000,outstandingMinor:15000}}:
    {rows:[{day:'2026-12-11',status:'PRESENT'}],limit:25,offset:0,nextOffset:null};
  }else if(url.pathname.endsWith('/records/preview')){previews++;body={confirmationId:'confirmation-fixture',studentId:student,admissionNo:'S01',previousName:row.name,name:data.name,expiresAt:new Date(Date.now()+300000).toISOString()};}
  else if(url.pathname.endsWith('/records/confirm')){confirms.push(data);row.name='Updated synthetic student';body={id:student};}
  else throw new Error('Unexpected API path: '+url.pathname);
  await route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('http://localhost:5173/'+html);
 await page.getByRole('button',{name:'Operations report',exact:true}).click();
 await page.getByText('Existing aggregate report',{exact:true}).waitFor();
 assert.equal(await page.getByRole('heading',{name:'School records',exact:true}).count(),0);
 enabled=true;await page.reload();await page.getByLabel('Find student',{exact:true}).fill('S01');await page.getByRole('button',{name:'Search students',exact:true}).click();
 await page.getByRole('button',{name:'Next students',exact:true}).click();
 await page.waitForFunction(()=>document.body.textContent.includes('Page 2'));assert.equal(queries.at(-1).arguments.offset,25);
 await page.getByRole('button',{name:'Select S01',exact:true}).click();await page.getByRole('button',{name:'View records',exact:true}).click();await page.getByText('PRESENT',{exact:true}).waitFor();
 await page.getByLabel('Record type',{exact:true}).selectOption('fees');await page.getByRole('button',{name:'View records',exact:true}).click();await page.getByText('F01',{exact:true}).waitFor();
 assert.match(await page.locator('body').innerText(),/Outstanding:.*150/);
 await page.getByLabel('New name',{exact:true}).fill('Updated synthetic student');await page.getByRole('button',{name:'Preview name update',exact:true}).click();
 await page.getByRole('group',{name:'Confirm student name update'}).waitFor();assert.equal(confirms.length,0);assert.equal(await page.getByRole('button',{name:'Confirm name update',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Cancel update',exact:true}).click();assert.equal(confirms.length,0);
 await page.getByRole('button',{name:'Preview name update',exact:true}).click();await page.getByRole('group',{name:'Confirm student name update'}).waitFor();
 await page.getByLabel('New name',{exact:true}).fill('Edited again');assert.equal(await page.getByRole('group',{name:'Confirm student name update'}).count(),0);
 await page.getByLabel('New name',{exact:true}).fill('Updated synthetic student');await page.getByRole('button',{name:'Preview name update',exact:true}).click();
 await page.getByLabel('I checked the student and the new name.').check();await page.getByRole('button',{name:'Confirm name update',exact:true}).click();await page.getByText('Student name updated.',{exact:true}).waitFor();
 assert.equal(previews,3);assert.deepEqual(confirms,[{confirmationId:'confirmation-fixture'}]);
 denied=true;await page.getByRole('button',{name:'Search students',exact:true}).click();await page.getByText('Access denied',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Select S01',exact:true}).count(),0);
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
 console.log('Assistant browser checks passed: disabled baseline, existing chat, search pagination, attendance, fees, preview, cancel, edit invalidation, confirmation and denied access.');
}finally{await browser?.close();await rm(html,{force:true});await rm(harness,{force:true});}
