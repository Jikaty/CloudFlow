const { _electron }=require('playwright-core'),path=require('path'),assert=require('assert')
;(async()=>{
let app=await _electron.launch({executablePath:path.resolve('../runtime/electron.exe'),args:['--user-data-dir='+path.resolve('../qaweb'+Date.now()),path.resolve('app'),'--mute-audio','--disable-gpu'],timeout:12000})
try{
let page=await app.firstWindow({timeout:7000})
page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>console.log(m.text().slice(0,200)))
page.setDefaultTimeout(7000)
await page.route('https://w.soundcloud.com/player/**',r=>r.request().url().includes('api.js')?r.fulfill({contentType:'text/javascript',body:`
const events={READY:"ready",PLAY:"play",PAUSE:"pause",FINISH:"finish",ERROR:"error",PLAY_PROGRESS:"time"}
let cbs={},widget=()=>({bind:(e,f)=>{cbs[e]=f;if(e==='ready')setTimeout(f,300)},play:()=>cbs.play(),toggle:()=>cbs.pause(),setVolume(){},getDuration:f=>f(162000)})
widget.Events=events
window.SC={Widget:widget}
`}):r.fulfill({contentType:'text/html',body:'<p>Test frame</p>'}))
await page.locator('.c1').click();await page.getByText('Ссылки',{exact:true}).click()
await page.locator('textarea').fill('https://soundcloud.com/test/abc https://soundcloud.com/test/def')
await page.locator('.modal .yellow').click()
await page.locator('.row .track').first().click()
await page.waitForTimeout(1400)
console.log(page.frames().map(f=>f.url()),await page.locator('footer').innerText())
await page.getByRole('button',{name:'Пауза',exact:true}).click()
await page.getByRole('button',{name:'Слушать',exact:true}).waitFor()
await page.frames().find(f=>f.url().includes('bridge')).evaluate(()=>cbs.finish())
await page.waitForTimeout(1100)
assert.match(await page.locator('footer').innerText(),/def/)
console.log('PASS')
}finally{await app.close()}
})().catch(e=>{console.error(e);process.exit(1)})

