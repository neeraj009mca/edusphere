import assert from 'node:assert/strict';
import {createServer, request as httpRequest} from 'node:http';
import {once} from 'node:events';
import {test} from 'node:test';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {createMcpHttpServer, httpOptions} from '../http.mjs';

const tenant='12345678-1234-4234-8234-123456789abc', other='12345678-1234-4234-8234-123456789abd';
const student='00000000-0000-4000-8000-000000000001';
const key='internal-test-key-01234567890123456789';
const row={id:student,school_id:student,class_id:student,admission_no:'S01',name:'Synthetic student',active:true};
async function listen(t,server){server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();return new Promise(resolve=>server.close(resolve))});return `http://127.0.0.1:${server.address().port}`;}
async function fixture(t,writes=false){
 const calls=[];let current=row.name;
 const api=await listen(t,createServer(async(req,res)=>{
  let body='';for await(const chunk of req)body+=chunk;
  calls.push({url:req.url,method:req.method,token:req.headers.authorization,body:body?JSON.parse(body):null});
  if(req.headers.authorization!=='Bearer user-a'||!req.url.startsWith(`/api/v1/t/${tenant}/`)){res.writeHead(403);res.end('secret');return;}
  res.setHeader('Content-Type','application/json');
  if(req.url.endsWith('/capabilities'))res.end('{"authorized":true}');
  else if(req.url.includes('/directory/students?'))res.end(JSON.stringify({rows:[{...row,name:current,private:'must not leave API'}],limit:1,offset:0,nextOffset:1}));
  else if(req.method==='PUT'){
   const data=JSON.parse(body);if(data.expectedName!==current){res.writeHead(409);res.end('private conflict');return;}current=data.name;res.end(JSON.stringify({id:student}));
  }else if(req.url.endsWith(`/students/${student}`))res.end(JSON.stringify({...row,name:current}));
  else if(req.url.includes('/attendance?'))res.end(JSON.stringify({rows:[{student_id:student,day:'2026-12-11',status:'PRESENT'}],limit:25,offset:0,nextOffset:null}));
  else if(req.url.includes('/fees?'))res.end(JSON.stringify({rows:[],limit:25,offset:0,nextOffset:null,currency:'INR',totals:{amountMinor:20000,paidMinor:5000,outstandingMinor:15000}}));
  else {res.writeHead(404);res.end('{}');}
 }));
 const origin=await listen(t,createMcpHttpServer({...httpOptions({EDUSPHERE_MCP_SHARED_KEY:key}),apiOrigin:new URL(api),allowWrites:writes}));
 const connect=async(tid=tenant,token='user-a')=>{
  const client=new Client({name:'http-verification',version:'1.0.0'});
  t.after(()=>client.close());
  await client.connect(new StreamableHTTPClientTransport(new URL(`${origin}/mcp/${tid}`),{requestInit:{headers:{Authorization:`Bearer ${token}`,'X-EduSphere-MCP-Key':key}}}));return client;
 };
 return {origin,calls,connect};
}

test('official MCP client discovers and calls paginated record tools with per-request credentials',async t=>{
 const f=await fixture(t);const client=await f.connect();
 const tools=(await client.listTools()).tools.map(x=>x.name);
 assert.ok(tools.includes('search_students'));assert.ok(!tools.includes('update_student_name'));
 const result=await client.callTool({name:'search_students',arguments:{query:'S01',limit:1,offset:0}});
 assert.equal(result.structuredContent.nextOffset,1);assert.equal(result.structuredContent.rows[0].id,student);
 assert.doesNotMatch(JSON.stringify(result),/must not leave API|user-a|internal-test-key/);
 assert.ok(f.calls.some(x=>x.url.includes('q=S01&limit=1&offset=0')));
 const attendance=await client.callTool({name:'get_student_attendance',arguments:{studentId:student,from:'2026-12-01',to:'2026-12-11'}});
 assert.equal(attendance.structuredContent.rows[0].status,'PRESENT');
 const fees=await client.callTool({name:'get_student_fees',arguments:{studentId:student}});
 assert.equal(fees.structuredContent.totals.outstandingMinor,15000);
 const before=f.calls.length;
 const invalid=await client.callTool({name:'search_students',arguments:{query:'x',tenant:other}});
 assert.equal(invalid.isError,true);
 assert.equal(f.calls.length,before+1); // authorization only; no record query for invalid arguments
 const range=await client.callTool({name:'get_student_attendance',arguments:{studentId:student,from:'2026-02-30',to:'2026-12-11'}});
 assert.equal(range.isError,true);
 await assert.rejects(f.connect(other));await assert.rejects(f.connect(tenant,'user-b'));
 assert.ok(f.calls.every(x=>x.token==='Bearer user-a'||x.token==='Bearer user-b'));
});

test('name updates require opt-in, exact confirmation and the expected previous value; never retry conflicts',async t=>{
 const f=await fixture(t,true);const client=await f.connect();
 const tool=(await client.listTools()).tools.find(x=>x.name==='update_student_name');assert.equal(tool.annotations.readOnlyHint,false);
 const args={studentId:student,expectedName:row.name,name:'Updated synthetic student'};
 assert.equal((await client.callTool({name:'update_student_name',arguments:args})).isError,true);
 assert.equal(f.calls.filter(x=>x.method==='PUT').length,0);
 assert.equal((await client.callTool({name:'update_student_name',arguments:{...args,confirm:true}})).structuredContent.id,student);
 const conflict=await client.callTool({name:'update_student_name',arguments:{...args,confirm:true}});
 assert.equal(conflict.isError,true);assert.match(conflict.content[0].text,/record changed/);
 assert.equal(f.calls.filter(x=>x.method==='PUT').length,2);
});

test('HTTP rejects missing keys, browser origins, hostile hosts, unsupported methods and oversized bodies',async t=>{
 const f=await fixture(t);
 const url=`${f.origin}/mcp/${tenant}`;
 const headers={'Content-Type':'application/json',Authorization:'Bearer user-a','X-EduSphere-MCP-Key':key};
 for(const [extra,status] of [[{'X-EduSphere-MCP-Key':''},401],[{Origin:'https://attacker.example'},403]]){
  const response=await fetch(url,{method:'POST',headers:{...headers,...extra},body:'{}'});assert.equal(response.status,status);
 }
 const hostile=await new Promise((resolve,reject)=>{const req=httpRequest(url,{method:'POST',headers:{...headers,Host:'attacker.example'}},res=>{res.resume();resolve(res.statusCode)});req.on('error',reject);req.end('{}')});
 assert.equal(hostile,403);
 assert.equal((await fetch(url,{headers})).status,405);
 assert.equal((await fetch(url,{method:'POST',headers,body:' '.repeat(16385)})).status,413);
 assert.equal((await fetch(url,{method:'POST',headers,body:'['})).status,400);
 assert.equal(f.calls.length,0);
});

test('HTTP configuration rejects unsafe origins and missing secrets',()=>{
 assert.throws(()=>httpOptions({}),/shared key/);
 for(const origin of ['http://remote.example','https://u:p@remote.example','https://remote.example/path'])assert.throws(()=>httpOptions({EDUSPHERE_MCP_SHARED_KEY:key,EDUSPHERE_MCP_API_ORIGIN:origin}),/origin/);
});
