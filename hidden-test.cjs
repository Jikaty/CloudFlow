const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
;(async()=>{
 const app=await _electron.launch({executablePath:path.resolve('../bundle080/CloudFlow.exe'),args:['--user-data-dir='+fs.mkdtempSync(path.resolve('../qa-hidden-')),'--mute-audio','--disable-gpu'],timeout:15000})
 try{
 const page=await app.firstWindow()
 page.setDefaultTimeout(8000)
 await page.locator('.network').waitFor()
 await app.evaluate(({session,app})=>{
   global.fixtureCount=8
   global.visibleCount=0
   app.on('browser-window-created',(_,win)=>win.once('show',()=>global.visibleCount++))
   const partition=session.fromPartition('persist:cloudflow-site')
   partition.protocol.handle('https',req=>new Response('<html><body><main><ul>'+Array.from({length:global.fixtureCount},(_,i)=>'<li><a href="/abc">Artist</a><a href="/abc/test-'+i+'">Test '+i+'</a></li>').reverse().join('')+'</ul></main></body></html>',{headers:{'content-type':'text/html'}}))
 })
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 await click('Моя музыка');await page.locator('.filters button').nth(1).click()
 await click('Перенести лайки')
 await page.locator('.row').first().waitFor()
 await page.getByText(/Перенос завершён/).first().waitFor({timeout:17000})
 assert.equal(await page.locator('.row').count(),8)
 assert.equal(await app.evaluate(()=>global.visibleCount),0)
 assert.equal(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().length),1)
 console.log('background import PASS')
 await page.evaluate(()=>window.flow.site('likes'))
 await page.waitForTimeout(650)
 await app.evaluate(({BrowserWindow})=>{
  const site=BrowserWindow.getAllWindows().find(w=>w.isVisible()&&w.webContents.getURL().startsWith('https:'))
  if(!site)throw Error('missing manual window')
  site.close()
  global.fixtureCount=9
 })
 await page.reload()
 await page.locator('.network').waitFor()
 await click('Моя музыка');await page.locator('.filters button').nth(1).click()
 await page.getByText('Test 8',{exact:true}).waitFor()
 assert.equal(await page.locator('.row').count(),9)
 assert.equal(await app.evaluate(()=>global.visibleCount),1)
 console.log('closed site + automatic incremental update PASS')
 }finally{await app.close()}
})().catch(err=>{console.error(err);process.exit(1)})





