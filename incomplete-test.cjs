const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs'),os=require('os'),assert=require('node:assert/strict')
const profile=fs.mkdtempSync(path.resolve('../qa-partial-'))

const fake=path.join(profile,'fixture.mjs')
function silence(seconds){
const wav=Buffer.alloc(44100*2*seconds+44)
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(44100,24);wav.writeUInt32LE(88200,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)

return wav
}
const original=path.join(profile,'Demo.wav')
fs.writeFileSync(original,silence(10))
fs.writeFileSync(fake,`import fs from 'node:fs';import path from 'node:path'
const args=process.argv.slice(2),folder=args[args.indexOf('-P')+1]
const root=path.dirname(path.dirname(folder)),file=path.join(folder,'Demo.wav')
if(fs.existsSync(file))throw Error('reused a previous download')
fs.copyFileSync(path.join(root,'source.wav'),file)
fs.writeFileSync(args.find(a=>a.endsWith('duration.txt')),'30')
console.log('CF_FILE '+file)
`)
const launch=()=>_electron.launch({executablePath:path.resolve('../bundle0120/CloudFlow.exe'),env:{...process.env,SOUNDCLOUD_CLIENT_ID:'',SOUNDCLOUD_CLIENT_SECRET:'',CLOUDFLOW_YTDLP:fake},args:['--user-data-dir='+profile,'--mute-audio','--disable-gpu']})
;(async()=>{
 let app=await launch()
 try{
  let page=await app.firstWindow()
  const by=n=>page.getByRole('button',{name:n,exact:true}).first()
  const click=n=>by(n).click()
  page.setDefaultTimeout(6000)

  await page.locator('.network').waitFor()
  await app.evaluate(({dialog},dir)=>dialog.showOpenDialog=async()=>({canceled:false,filePaths:[dir]}),profile)
  await page.evaluate(()=>window.flow.downloadDir('choose'))
  await app.evaluate(({dialog},f)=>dialog.showOpenDialog=async()=>({canceled:false,filePaths:[f]}),original)
  await page.evaluate(async()=>{
    const [row]=await window.flow.import('single')
    const url='https://soundcloud.com/fixture/partial'
    const track={id:url,url,artist:'Demo',title:'Partial',duration:30,localId:row.id,manualFile:true}
    await window.flow.save({tracks:[track],offline:true,likes:[url],queue:[url],index:0,volume:50,history:{},autoSync:false,pos:0})
  })
  await app.close()
  app=await launch()
  page=await app.firstWindow()
  page.setDefaultTimeout(9000)
  await click('Все треки')
  await by('Не скачано').waitFor()
  assert.equal(await page.locator('.row time').innerText(),'0:30')
  assert.equal(await page.locator('.row .available').count(),0)
  await page.locator('.network').click()
  await click('Не скачано')
  const source=path.join(profile,'source.wav')
  fs.writeFileSync(source,silence(10))
  await click('Скачать заново')
  await page.locator('[role=alert]').filter({hasText:'не полностью'}).first().waitFor()
  assert.equal(await page.locator('.row .available').count(),0)
  fs.writeFileSync(source,silence(30))
  await click('Скачать заново')
  await page.locator('.row .available').waitFor()
  assert.equal(fs.statSync(original).size,silence(10).length)
  assert.equal(fs.statSync(path.join(profile,'Demo (2).wav')).size,silence(30).length)
  await page.locator('.network').click()
  await page.reload()
  await click('Все треки')
  await page.locator('.row .available').waitFor()
  assert.equal(await page.locator('.row time').innerText(),'0:30')
  console.log('Offline restart, rejection of partial file, clean retry and preservation of original PASS')
 }finally{await app.close()}
})().catch(err=>{console.error(err);process.exit(1)})
