import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
// Log only paths/statuses, never OAuth query strings, headers or token bodies.
const apiPath=url=>{try{const u=new URL(url);return u.pathname.startsWith('/api/v1/')?u.pathname:null}catch{return null}};
page.on('response',r=>{const p=apiPath(r.url());if(p)console.log('API',r.request().method(),p,r.status())});
page.on('requestfailed',r=>{const p=apiPath(r.url());if(p)console.log('API request failed',r.method(),p,r.failure()?.errorText)});
page.on('pageerror',e=>console.log('Browser exception',e.name));
try{
 await page.goto('http://localhost:5173');
 await page.getByRole('button',{name:'Sign in securely'}).click();
 await page.locator('#username').fill('admin-b');
 await page.locator('#password').fill('Demo-only-2026!');
 await page.locator('#kc-login').click();
 await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
 await page.getByRole('option',{name:/Test Beta/}).waitFor({state:'attached'});
 await page.getByRole('heading',{name:'Attendance today'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Operator view'}).count(),0);
 await page.getByRole('button',{name:'Dark mode'}).click();
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await page.getByRole('button',{name:'Light mode'}).click();
 await page.getByRole('button',{name:'Notifications',exact:true}).click();
 await page.getByRole('heading',{name:'Notification preferences'}).waitFor();
 const email=page.getByRole('checkbox',{name:'EMAIL',exact:true});
 await email.waitFor();
 assert.equal(await email.isChecked(),false);
 await email.click();
 await page.getByRole('checkbox',{name:'EMAIL',checked:true}).waitFor();
 await page.getByRole('button',{name:'Refresh preferences'}).click();
 await page.getByRole('checkbox',{name:'EMAIL',checked:true}).waitFor();
 await email.click();
 await page.getByRole('checkbox',{name:'EMAIL',checked:false}).waitFor();
 await page.getByRole('button',{name:'Students',exact:true}).click();
 await page.getByRole('searchbox').waitFor();
 await page.getByRole('searchbox').fill('B01');
 await page.getByText('Synthetic B01',{exact:true}).waitFor();
 await page.getByRole('searchbox').fill('impossible-match');
 await page.getByText('No matching records.').waitFor();
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
 await page.screenshot({path:'browser-verification.png',fullPage:true});
 console.log('Authenticated browser smoke checks passed');
}catch(error){
 await page.screenshot({path:'browser-verification.png',fullPage:true}).catch(()=>{});
 throw error;
}finally{await browser.close()}
