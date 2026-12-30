const {_electron}=require('playwright-core'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
let app=await _electron.launch({executablePath:path.resolve('../bundle080/CloudFlow.exe'),args:['--user-data-dir='+path.resolve('../account'+Date.now()),'--mute-audio','--disable-gpu'],timeout:12000})
try{
let page=await app.firstWindow({timeout:8000})
page.setDefaultTimeout(7500)
await page.locator('.c1').click()
const click=name=>page.getByRole('button',{name,exact:true}).click()
const other=app.waitForEvent('window',{timeout:12000})
await click('Войти в SoundCloud')
let web=await other
web.on('pageerror',e=>console.log('page error',e.message.slice(0,100)))
await web.frameLocator('iframe[src*="secure.soundcloud.com/web-auth"]').first().locator('input').first().waitFor({state:'attached',timeout:22000})
console.log(web.url(),web.frames().map(f=>f.url().split('?')[0]))
console.log((await web.locator('body').innerText()).slice(0,350))
assert.equal(new URL(web.url()).hostname,'soundcloud.com')
assert.equal(await web.evaluate(()=>typeof window.flow),'undefined')
console.log('inputs',await Promise.all(web.frames().map(async f=>f.locator('input').count().catch(()=>-1))))
console.log('menu test',await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().length))
await app.evaluate(({BrowserWindow})=>{
 let w=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().startsWith('https://soundcloud.com'))
 w.webContents.session.cookies.set({url:'https://soundcloud.com',name:'test_cloudflow',value:'test',expirationDate:Date.now()/1000+3600})
})
let loginFrame=web.frames().find(f=>f.url().startsWith('https://secure.soundcloud.com/web-auth'))
if(loginFrame) console.log('form', (await loginFrame.locator('body').innerText()).slice(0,320))
await web.evaluate(()=>{let a=document.createElement('a');a.id='cf-test';a.href='/you/likes';a.innerText='likes';a.style='position:fixed;inset:0 auto auto 0;z-index:2147483647';document.body.appendChild(a)})
await web.locator('#cf-test').click({timeout:4000})
await web.waitForTimeout(800)
console.log('likes',web.url())
await app.evaluate(({BrowserWindow,Menu})=>{
 let w=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().startsWith('https://soundcloud.com'))
 const original=Menu.prototype.popup
 try{
   Menu.prototype.popup=function(){this.items[0].click()}
   w.webContents.emit('context-menu',{}, {linkURL:'https://soundcloud.com/fixture/sample-track'})
 }finally{Menu.prototype.popup=original}
})
await page.getByText('sample track',{exact:true}).waitFor()
console.log('context menu PASS')
await web.close()
await page.locator('.track').first().waitFor()
await page.getByRole('button',{name:'Аккаунт и импорт',exact:true}).count().then(async n=>{
 if(n)await click('Аккаунт и импорт')
 else{await click('Добавить');await page.locator('.source').first().click()}
})
await click('Очистить сессию сайта в CloudFlow')
await page.getByText('Сессия сайта удалена с этого компьютера').waitFor()
assert.equal(await app.evaluate(async ({session})=>(await session.fromPartition('persist:cloudflow-site').cookies.get({name:'test_cloudflow'})).length),0)
console.log('PASS')
}finally{await app.close()}
})().catch(e=>{console.error(e);process.exit(1)})







