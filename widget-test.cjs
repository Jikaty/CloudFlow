const { _electron }=require('playwright-core'),path=require('path'),assert=require('assert')
;(async()=>{
let app=await _electron.launch({executablePath:path.resolve('../bundle0120/CloudFlow.exe'),args:['--user-data-dir='+path.resolve('../qaweb'+Date.now()),'--mute-audio','--disable-gpu'],timeout:12000})
try{
let page=await app.firstWindow({timeout:7000})
page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>console.log(m.text().slice(0,200)))
page.setDefaultTimeout(7000)
await page.route('https://w.soundcloud.com/player/**',r=>r.request().url().includes('api.js')?r.fulfill({contentType:'text/javascript',body:`
const events={READY:"ready",PLAY:"play",PAUSE:"pause",FINISH:"finish",ERROR:"error",PLAY_PROGRESS:"time"}
let cbs={},widget=()=>({bind:(e,f)=>{cbs[e]=f;if(e==='ready')setTimeout(f,300)},play:()=>cbs.play(),toggle:()=>{window.paused=!window.paused;window.paused?cbs.pause():cbs.play()},seekTo:n=>window.seek=n,setVolume:n=>window.vol=n,getDuration:f=>f(162000)})
widget.Events=events
window.SC={Widget:widget}
`}):r.fulfill({contentType:'text/html',body:'<p>Test frame</p>'}))
await page.locator('.c1').click();await page.getByText('Ссылки',{exact:true}).click()
await page.locator('textarea').fill('https://soundcloud.com/test/abc https://soundcloud.com/test/def')
await page.locator('.modal .yellow').click()
const bounds=()=>page.locator('article').boundingBox()
await page.locator('article').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
const before=await bounds()
await page.locator('.row .track').first().click()
await page.waitForTimeout(1400)
console.log(page.frames().map(f=>f.url()),await page.locator('footer').innerText())
assert.deepStrictEqual(await bounds(),before)
assert(await page.locator('#widget').isHidden())
assert.equal(await page.locator('#widget').count(),1)
assert.equal(await page.locator('.row time').first().innerText(),'2:42')
const bridge=page.frames().find(f=>f.url().includes('bridge'))
await page.getByLabel('Позиция').press('ArrowRight')
await page.locator('footer input[aria-label="Громкость"]').press('ArrowLeft')
await bridge.waitForFunction(()=>window.seek===1000&&window.vol===64)
// Between two progress events the bar advances, then freezes on pause.
await bridge.evaluate(()=>cbs.time({currentPosition:1500}))
const slider=page.locator('.progress input')
await page.waitForFunction(()=>document.querySelector('.progress input').valueAsNumber>1.55)
assert(await slider.evaluate(input=>input.valueAsNumber<=2))
await page.getByRole('button',{name:'Пауза',exact:true}).click()
await page.getByRole('button',{name:'Слушать',exact:true}).waitFor()
const pausedAt=await slider.inputValue()
await page.waitForTimeout(140)
assert.equal(await slider.inputValue(),pausedAt)
await page.locator('footer').getByRole('button',{name:'Слушать',exact:true}).click()
await page.getByRole('button',{name:'Пауза',exact:true}).waitFor()
await page.frames().find(f=>f.url().includes('bridge')).evaluate(()=>cbs.finish())
await page.waitForTimeout(1100)
assert.match(await page.locator('footer').innerText(),/def/)
assert(await page.locator('#widget').isHidden());assert.deepStrictEqual(await bounds(),before);console.log('PASS')
}finally{await app.close()}
})().catch(e=>{console.error(e);process.exit(1)})


