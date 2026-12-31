const {contextBridge,ipcRenderer}=require('electron')
if(process.isMainFrame)contextBridge.exposeInMainWorld('flow',{
 ...Object.fromEntries(['read','catalog','webSearch','keys','duration','fileDuration','copyLiked','copyFolder','position','save','import','proxy','sync','open','check','site','forgetSite','browserLogin','account','likes','unlink','scan','roots','offline','changeLike','importSite','stopSite','download','downloadCancel','downloadDir','downloadState','recoverDownloads'].map(n=>[n,(...args)=>ipcRenderer.invoke(n,...args)])),
 ...Object.fromEntries(['key','savedAudio','track','siteError','importStatus','downloadProgress'].map(n=>[n,fn=>{ipcRenderer.on(n,(_,k)=>fn(k))}]))
})

