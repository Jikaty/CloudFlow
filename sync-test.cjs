const {_electron}=require('playwright-core'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
let app=await _electron.launch({executablePath:path.resolve('../bundle0120/CloudFlow.exe'),args:['--user-data-dir='+path.resolve('../qaSync'+Date.now()),'--mute-audio','--disable-gpu'],timeout:12000})
try{
const page=await app.firstWindow({timeout:8000})
page.setDefaultTimeout(7500)
await page.locator('.network').waitFor()
await app.evaluate(({ipcMain})=>{
 for(let n of ['account','likes','changeLike'])ipcMain.removeHandler(n)
 ipcMain.handle('account',()=>({connected:true,configured:true}))
 const row=n=>({id:'https://soundcloud.com/test/'+n,url:'https://soundcloud.com/test/'+n,artist:'Test',title:n,urn:'soundcloud:tracks:31'})
 let first=true
 ipcMain.handle('likes',()=>{
  let t=first?'First':'Second'
  first=false
  return [row(t)]
 })
 ipcMain.handle('changeLike',(_,data)=>{
   if(data.value!==false||data.urn!=='soundcloud:tracks:31')throw Error('Incorrect outgoing action')
   return data.urn
 })
})
await page.addInitScript(()=>{const now=Date.now;Date.now=()=>now()+performance.now()*5})
await page.reload()
let click=name=>page.getByRole('button',{name,exact:true}).first().click()
await click('Лайкнутые')
await page.locator('.row').getByText('First').waitFor()
console.log('initial import PASS')
await page.locator('.row').getByText('Second').waitFor({timeout:71000})
assert.equal(await page.locator('.row').count(),1)
console.log('5 min OAuth sync (accelerated clock) PASS')
await click('Настройки')
await page.getByText('Отправлять мои лайки и снятие лайков в SoundCloud').click()
await click('Лайкнутые')
await click('Снять отметку')
await page.locator('.row').waitFor({state:'detached'})
console.log('outgoing like toggle PASS')
}finally{await app.close()}
})().catch(e=>{console.error(e);process.exit(1)})





