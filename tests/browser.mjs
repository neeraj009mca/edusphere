import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto('http://localhost:5173');
 await page.getByRole('button',{name:'Sign in securely'}).click();
 await page.locator('#username').fill('admin-b');
 await page.locator('#password').fill('Demo-only-2026!');
 await page.locator('#kc-login').click();
 await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
 await page.getByRole('heading',{name:'Attendance today'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Operator view'}).count(),0);
 await page.getByRole('button',{name:'Dark mode'}).click();
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await page.getByRole('button',{name:'Light mode'}).click();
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
}finally{await browser.close()}
