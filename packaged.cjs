const { _electron }=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('assert')
;(async()=>{
let app=await _electron.launch({executablePath:path.resolve('../bundle092/CloudFlow.exe'),args:['--user-data-dir='+path.resolve('../qa'+Date.now()),'--mute-audio','--disable-gpu'],timeout:12000})
try{
let page=await app.firstWindow({timeout:7000})
page.on('response',r=>{if(r.url().includes('audio/'))console.log(r.url(),r.status())});page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>{if(m.type()=='error')console.log(m.text().slice(0,200))})
page.setDefaultTimeout(4500)
await page.waitForTimeout(800)
console.log(await page.locator('body').innerText())
const shot=async n=>fs.writeFileSync('../'+n+'.png',Buffer.from(await app.evaluate(async({BrowserWindow})=>(await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64')),'base64'));await shot('preview')
const btn=name=>page.getByRole('button',{name,exact:true}).first().click()
const audio=Buffer.alloc(44100*2*3+44)
audio.write('RIFF');audio.writeUInt32LE(audio.length-8,4);audio.write('WAVEfmt ',8);audio.writeUInt32LE(16,16);audio.writeUInt16LE(1,20);audio.writeUInt16LE(1,22);audio.writeUInt32LE(44100,24);audio.writeUInt32LE(88200,28);audio.writeUInt16LE(2,32);audio.writeUInt16LE(16,34);audio.write('data',36);audio.writeUInt32LE(audio.length-44,40)
let files=['Alpha','Beta','Gamma'].map(n=>{let f=path.resolve('../Test - '+n+'.wav');fs.writeFileSync(f,audio);return f})
await app.evaluate(({dialog},files)=>dialog.showOpenDialog=async()=>({filePaths:files}),files)
await btn('Добавить')
await page.locator('.source').nth(1).click()
await page.waitForTimeout(800)
console.log(await page.locator('body').innerText())
await btn('Перемешать')
await page.waitForTimeout(1100)
console.log('player',await page.locator('footer').innerText())
await shot('playing')
await btn('Пауза')
await btn('Слушать')
await btn('Открыть очередь')
await page.waitForTimeout(3200)
console.log('queue',await page.locator('.row').count())
assert.equal(await page.locator('.row').count(),2)
await btn('Настройки')
await btn('Сохранить и проверить')
await page.waitForTimeout(1000)
console.log(await page.locator('.settings').innerText())
}finally{await app.close()}
})().catch(e=>{console.error(e);process.exit(1)})








