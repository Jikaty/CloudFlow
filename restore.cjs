const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('assert'),http=require('http')
;(async()=>{
let qa=path.resolve('..',fs.readdirSync('..').filter(f=>/^qa\d+$/.test(f)).sort().at(-1))
let app=await _electron.launch({executablePath:path.resolve('../bundle080/CloudFlow.exe'),args:['--user-data-dir='+qa,'--mute-audio','--disable-gpu']})
let server=http.createServer(),hits=[]
server.on('connect',(req,socket)=>{hits.push(req.url);socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')})
try{
let page=await app.firstWindow()
page.setDefaultTimeout(5000)
await page.locator('footer').waitFor()
console.log('restored',await page.locator('footer').innerText())
await page.getByRole('button',{name:'Открыть очередь'}).click()
assert.equal(await page.locator('.row').count(),2)
await page.getByRole('button',{name:'Слушать',exact:true}).click()
await page.getByRole('button',{name:'Пауза',exact:true}).click()
await new Promise(r=>server.listen(0,'127.0.0.1',r))
await page.getByRole('button',{name:'Настройки',exact:true}).click()
await page.locator('select').selectOption('http')
await page.locator('input[type=number]').fill(String(server.address().port))
await page.getByText('Сохранить и проверить').click()
await page.waitForTimeout(1400)
console.log('proxy requests',hits)
assert(hits.includes('w.soundcloud.com:443'))
console.log('PASS')
}finally{server.close();await app.close()}
})().catch(e=>{console.error(e);process.exit(1)})





