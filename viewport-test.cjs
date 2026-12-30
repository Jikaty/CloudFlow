const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
const profile=fs.mkdtempSync(path.resolve('../qa-scroll-'))
const launch=()=>_electron.launch({executablePath:path.resolve('../bundle093/CloudFlow.exe'),args:['--user-data-dir='+profile,'--mute-audio','--disable-gpu'],timeout:15000})
;(async()=>{
let app=await launch()
try{
 const page=await app.firstWindow()
 page.setDefaultTimeout(7500)
 page.on('pageerror',err=>console.error(err.message))
 await page.locator('.network').waitFor()
 const seed=await page.evaluate(async()=>{
    const {state}=await window.flow.read()
    const tracks=Array.from({length:10000},(_,i)=>({id:'https://soundcloud.com/test/t'+i,url:'https://soundcloud.com/test/t'+i,artist:'Test',title:'Track '+i}))
    await window.flow.save({...state,tracks,likes:tracks.map(t=>t.id),autoSync:false})
    return tracks.length
 })
 await page.reload()
 await page.getByRole('button',{name:'Моя музыка',exact:true}).click()
 await page.locator('.filters button').nth(1).click()
 await page.locator('.row').first().waitFor()
 for(const pos of [0,.5,1,.05,1]){
    await page.locator('article').evaluate((a,r)=>a.scrollTop=a.scrollHeight*r,pos)
    await page.waitForTimeout(210)
    const result=await page.locator('.row').evaluateAll(rows=>[rows.length,rows[0].ariaPosInSet,rows.at(-1).ariaPosInSet,rows.at(-1).querySelector('strong').innerText])
    console.log(pos,result)
    assert(result[0]>0&&result[0]<38)
    if(pos===1)assert.equal(result[3],'Track 9999')
 }
 await page.locator('.row').last().getByRole('button',{name:'Снять отметку'}).click()
 await page.waitForTimeout(250)
 assert.equal(await page.locator('.row strong').last().innerText(),'Track 9998')
 await page.locator('.search input').fill('Track 8712')
 await page.getByText('Track 8712',{exact:true}).waitFor()
 assert.equal(await page.locator('.row').count(),1)
 await app.close()
 app=await launch()
 const second=await app.firstWindow()
 await second.locator('.network').waitFor()
 assert.equal((await second.evaluate(async()=> (await window.flow.read()).state.likes.length)),9999)
 assert.equal(app.windows().length,1)
 console.log('restart, search and virtual list PASS')
}finally{await app.close()}
})().catch(err=>{console.error(err);process.exit(1)})



