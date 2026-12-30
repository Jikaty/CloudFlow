const { _electron }=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('assert')
;(async()=>{
let app=await _electron.launch({executablePath:path.resolve('../bundle092/CloudFlow.exe'),args:['--user-data-dir='+path.resolve('../nettest'+Date.now()),'--mute-audio','--disable-gpu'],timeout:12000})
try{
let page=await app.firstWindow({timeout:7000})
page.on('response',r=>{if(r.url().includes('audio/'))console.log(r.url(),r.status())});page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>{if(m.type()=='error')console.log(m.text().slice(0,200))})
page.setDefaultTimeout(18000)
const click=name=>page.getByRole('button',{name,exact:true}).click()
await click('Настройки')
for(const name of ['BlackTemple','Напрямую / zapret','WARP']){
 await click(name)
 console.log(name,await page.locator('select').inputValue())
 if(name==='WARP'){assert.equal(await page.locator('input[type=number]').inputValue(),'40000');continue}
 await click('Сохранить и проверить')
 await page.getByText(/Маршрут виджета/).waitFor()
 const result=await page.getByText(/Маршрут виджета/).innerText()
 console.log(result)
 assert(result.includes(name==='BlackTemple'?'127.0.0.1:10808':'DIRECT'))
}
}finally{await app.close()}
})().catch(e=>{console.error(e);process.exit(1)})





