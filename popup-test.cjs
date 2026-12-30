const {_electron}=require('playwright-core'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
let app=await _electron.launch({executablePath:path.resolve('../bundle092/CloudFlow.exe'),args:['--user-data-dir='+path.resolve('../account'+Date.now()),'--mute-audio','--disable-gpu'],timeout:12000})
try{
app.on('console',m=>{if(m.text().startsWith('popup'))console.log(m.text())});let page=await app.firstWindow({timeout:8000})
page.setDefaultTimeout(7500)
await page.locator('.c1').click()
const click=name=>page.getByRole('button',{name,exact:true}).click()
const other=app.waitForEvent('window',{timeout:12000})
console.log((await page.locator('.modal').innerText()).slice(0,200));await page.getByRole('button',{name:'Войти в SoundCloud',exact:true}).evaluate(el=>el.click())
await page.waitForTimeout(1200);console.log(await page.locator('.notice').allInnerTexts(),app.windows().length,await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().map(w=>w.webContents.getURL().split('?')[0])));let web=await other
web.on('pageerror',e=>console.log('page error',e.message.slice(0,100)))
await web.frameLocator('iframe[src*="secure.soundcloud.com/web-auth"]').first().locator('input').first().waitFor({state:'attached',timeout:22000})
const f=web.frames().find(f=>f.url().startsWith('https://secure.soundcloud.com/web-auth'))
for(const provider of process.argv.slice(2)){
 await f.getByText('Continue with '+provider,{exact:true}).first().evaluate(el=>el.click())
 await web.waitForTimeout(4800)
 let err=(await f.locator('body').innerText()).includes('enable popup')
 console.log(provider,'blocked',err,'windows',app.windows().map(w=>w.url().split('?')[0].slice(0,95)))
  assert.equal(err,false)
 const w=app.windows().find(x=>x!==page&&x!==web)
 assert(w)
 await w.waitForURL(/^https:\/\/(accounts\.google\.com|appleid\.apple\.com|www\.facebook\.com)\//,{waitUntil:'commit',timeout:12000})
 console.log(provider,new URL(w.url()).hostname)
 assert.equal(await w.evaluate(()=>typeof window.flow),'undefined')
 await w.close()
}
}finally{await app.close()}
})().catch(e=>{console.error(e);process.exit(1)})








