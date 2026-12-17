// Serve only dist below a project prefix to catch accidental root-relative URLs.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

const files=new Map();
const server=createServer(async (req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.split('/SNUSimulator/')[1];
  if (name===undefined || !/^[a-zA-Z0-9_./-]*$/.test(name) || name.includes('..')) return res.writeHead(404).end();
  try {
    const file=name || 'index.html';
    const data=await readFile('dist/'+file);
    files.set(file,gzipSync(data).length);
    const type={html:'text/html',css:'text/css',js:'text/javascript',geojson:'application/geo+json'};
    res.setHeader('Content-Type',type[file.split('.').pop()] || 'application/octet-stream');
    res.end(data);
  } catch {res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  page.on('response',r=>{ if(!r.ok()) errors.push(r.url()); });
  await page.goto('http://127.0.0.1:'+server.address().port+'/SNUSimulator/');
  await page.waitForSelector('#loading.hidden');
  const ready=await page.evaluate(()=>performance.now());
  await page.click('#btn-explore');
  await page.waitForSelector('#hud',{state:'visible'});
  await page.keyboard.press('m');
  await page.fill('#map-search','Inner Gate');
  await page.getByText('Location unconfirmed').waitFor();
  assert.deepEqual(errors,[]);
  console.log({ready,files,compressedBytes:[...files.values()].reduce((a,b)=>a+b,0)});
} finally {
  await browser?.close();
  server.close();
}
