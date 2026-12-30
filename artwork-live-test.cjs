const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
const profile=fs.mkdtempSync(path.resolve('../qa-art-'))
const launch=()=>_electron.launch({executablePath:path.resolve('../bundle094/CloudFlow.exe'),args:['--user-data-dir='+profile,'--mute-audio','--disable-gpu']})
;(async()=>{
 let app=await launch()
 try{
  let page=await app.firstWindow()
  await page.locator('.hero').waitFor()
  await app.evaluate(({session})=>{
   const ses=session.defaultSession,fetch=ses.fetch.bind(ses)
   global.calls=[]
   ses.fetch=async(url,o)=>{
    if(String(url).startsWith('https:'))global.calls.push(url)
    return fetch(url,o)
   }
  })
  await page.evaluate(async()=>{
   const {state}=await window.flow.read()
   const id='https://soundcloud.com/forss/flickermood'
   await window.flow.save({...state,tracks:[{id,url:id,artist:'Forss',title:'Flickermood'}],queue:[id],index:0,likes:[id],autoSync:false,history:{[id]:{count:1,last:1}}})
  })
  await page.reload()
  const check=async()=>{
   await page.waitForFunction(()=>document.querySelector('.row time')?.textContent==='3:33',null,{timeout:12000})
   await page.waitForFunction(()=>['footer','.row'].every(s=>document.querySelector(s+' .cover img')?.naturalWidth===128),null,{timeout:14000})
  }
  try{await check()}finally{console.log(await app.evaluate(()=>global.calls))}
  assert.equal((await app.evaluate(()=>global.calls.filter(u=>u.includes('oembed')||u.includes('sndcdn')))).length,2)
  await page.evaluate(async()=>{await window.flow.offline(true);const {state}=await window.flow.read();await window.flow.save({...state,offline:true})})
  await app.close()
  app=await launch()
  page=await app.firstWindow()
  await check()
  assert.equal(await page.locator('footer img[src*="offline"]').count(),1)
  console.log('Live SoundCloud thumbnail, player, history, offline restart PASS')
 }finally{await app.close()}
})().catch(err=>{console.error(err);process.exit(1)})

