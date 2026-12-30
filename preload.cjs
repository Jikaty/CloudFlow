const {contextBridge,ipcRenderer}=require('electron')
if(process.isMainFrame)contextBridge.exposeInMainWorld('flow',{...Object.fromEntries(['read','position','save','import','proxy','sync','open','check'].map(n=>[n,(...args)=>ipcRenderer.invoke(n,...args)])),key:fn=>ipcRenderer.on('key',(_,k)=>fn(k))})

