const p=require('puppeteer-core');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await p.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage'],defaultViewport:{width:1440,height:950}});
const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await pg.goto('https://ehabmahmoudramadan-crypto.github.io/docuflow/',{waitUntil:'networkidle2'});await sleep(1500);
await pg.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Enter the demo workspace')).click()});
await sleep(4000);
await pg.goto('https://ehabmahmoudramadan-crypto.github.io/docuflow/#/editor',{waitUntil:'networkidle2'});await sleep(3000);
const input=await pg.$('input[type=file]');
await input.uploadFile('/tmp/scope-note.txt');
await sleep(5000);
const rows=await pg.$$eval('.card .row .cell-sub',e=>e.map(x=>x.textContent.trim()).filter(t=>t.includes('KB'))).catch(()=>[]);
await pg.screenshot({path:'/tmp/live/L14-attachment.png'});
console.log(JSON.stringify({attachmentRows:rows,errs}));await b.close()})();
