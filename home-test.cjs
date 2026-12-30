const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
const profile=fs.mkdtempSync(path.resolve('../qa-home-'))
;(async()=>{
 const app=await _electron.launch({executablePath:path.resolve('../bundle092/CloudFlow.exe'),args:['--user-data-dir='+profile,'--mute-audio','--disable-gpu']})
 try{
  assert.equal(path.resolve(await app.evaluate(({app})=>app.getPath('userData'))),profile)
  const page=await app.firstWindow()
  page.setDefaultTimeout(10000)
  await page.locator('.hero').waitFor()
  await page.evaluate(async()=>{
   const {state}=await window.flow.read()
   const tracks=Array.from({length:847},(_,i)=>({id:'https://soundcloud.com/test/t'+i,url:'https://soundcloud.com/test/t'+i,artist:'Test',title:'Track '+i}))
   await window.flow.save({...state,tracks,likes:tracks.map(t=>t.id),autoSync:false,history:Object.fromEntries(tracks.map((t,i)=>[t.id,{last:i+1,count:1}]))})
  })
  await page.reload()
  await page.locator('.hero .mix').waitFor()
  await page.locator('.hero img').evaluate(img=>img.decode())
  const times=[]
  for(let i=0;i<7;i++){
   await page.getByRole('button',{name:'Моя музыка',exact:true}).click()
   await page.locator('.row').first().waitFor()
   await page.waitForTimeout(300)
   times.push(await page.evaluate(async()=>{
    const home=[...document.querySelectorAll('aside button')].find(b=>b.textContent==='Главная')
    const start=performance.now()
    home.click()
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    return Math.round(performance.now()-start)
   }))
   assert.equal(await page.locator('.hero img').evaluate(img=>img.naturalWidth),2160)
   assert.equal(await page.locator('.row strong').first().innerText(),'Track 846')
   assert.match(await page.locator('.card').first().innerText(),/847/)
  }
  console.log('Home click to second frame (ms)',times,'median',times.slice().sort((a,b)=>a-b)[3])
 }finally{await app.close()}
})().catch(err=>{console.error(err);process.exit(1)})
