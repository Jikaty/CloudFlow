const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
const profile=fs.mkdtempSync(path.resolve('../qa-repeat-'))
const launch=()=>_electron.launch({executablePath:path.resolve('../bundle0120/CloudFlow.exe'),args:['--user-data-dir='+profile,'--mute-audio','--disable-gpu'],timeout:15000})
;(async()=>{
const app=await launch()
try{
const page=await app.firstWindow()
page.setDefaultTimeout(6000)
page.on('pageerror',e=>console.error(e.message))
const btn=name=>page.getByRole('button',{name,exact:true}).first().click()
const audio=Buffer.alloc(44100*2*2+44)
audio.write('RIFF');audio.writeUInt32LE(audio.length-8,4);audio.write('WAVEfmt ',8);audio.writeUInt32LE(16,16);audio.writeUInt16LE(1,20);audio.writeUInt16LE(1,22);audio.writeUInt32LE(44100,24);audio.writeUInt32LE(88200,28);audio.writeUInt16LE(2,32);audio.writeUInt16LE(16,34);audio.write('data',36);audio.writeUInt32LE(audio.length-44,40)
const files=['First','Second','Third'].map(n=>{const f=path.resolve(profile,'Loop - '+n+'.wav');fs.writeFileSync(f,audio);return f})
await app.evaluate(({dialog},files)=>dialog.showOpenDialog=async()=>({filePaths:files}),files)
await btn('Добавить')
await page.locator('.source').nth(1).click()
await page.locator('.row').nth(2).waitFor()
const control=name=>page.locator('footer').getByRole('button',{name,exact:true})
const click=name=>control(name).click()
const state=()=>page.evaluate(async()=>(await window.flow.read()).state)
const waitState=async(test,timeout=12000)=>{
 const until=Date.now()+timeout
 for(;;){
  const st=await state()
  if(test(st))return st
  if(Date.now()>until)throw new Error('Timeout waiting for player state')
  await new Promise(r=>setTimeout(r,80))
 }
}
const playing=()=>page.waitForFunction(()=>!!document.querySelector('footer button[aria-label="Пауза"]'),null,{timeout:8000})
const queue=()=>waitState(st=>st.queue.length===3)
// Queue loop: last track automatically wraps to the first one
await click('Повтор: выключен')
await control('Повтор очереди').waitFor()
await page.locator('.row .track').first().click()
await playing()
await waitState(st=>st.index===0&&st.queue.length===3)
const seq=[0]
let prev=0
const until=Date.now()+12000
while(seq.length<4){
 const st=await state()
 assert.equal(st.queue.length,3)
 assert.equal(st.repeat,'all')
 if(st.index!==prev){seq.push(st.index);prev=st.index}
 if(Date.now()>until)throw new Error('Queue did not wrap: '+JSON.stringify(seq))
 await new Promise(r=>setTimeout(r,70))
}
assert.deepEqual(seq.slice(0,4),[0,1,2,0])
// Track loop: current track restarts without advancing
await click('Повтор очереди')
await control('Повтор трека').waitFor()
const icon=await control('Повтор трека').locator('svg').getAttribute('class')
assert.match(icon,/lucide-repeat\b/)
assert.doesNotMatch(icon,/repeat-1/)
const one=await waitState(st=>st.repeat==='one'&&st.index===0)
const id=one.queue[0],count=one.history[id].count
const again=await waitState(st=>st.repeat==='one'&&st.index===0&&st.queue.length===3&&(st.history[id]?.count||0)>=count+2)
assert.equal(again.queue[0],id)
// Off: queue plays to the end and finishes
await click('Повтор трека')
await control('Повтор: выключен').waitFor()
await waitState(st=>st.repeat==='off')
const ended=await waitState(st=>st.repeat==='off'&&st.queue.length===0&&st.index===0)
assert.equal(ended.queue.length,0)
await page.locator('.notice').getByText('Очередь закончилась').waitFor({timeout:4000})
console.log('Repeat modes: queue loop, track loop, off at queue end PASS')
}finally{await app.close()}
})().catch(err=>{console.error(err);process.exit(1)})
