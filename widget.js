const [url,vol]=JSON.parse(decodeURIComponent(location.hash.slice(1)))
const tell=(type,value)=>parent.postMessage({type,value},'flow://home')
if(!window.SC)tell('failed')
else{
 const frame=document.querySelector('iframe')
 frame.src='https://w.soundcloud.com/player/?color=%23ffb700&show_comments=false&show_reposts=false&show_related=false&url='+encodeURIComponent(url)
 const w=SC.Widget(frame),e=SC.Widget.Events
 let ready=false
 w.bind(e.READY,()=>{
   if(ready)return
   ready=true
   w.setVolume(vol);tell('ready')
   w.getDuration(d=>tell('duration',d/1000))
   w.play()
 })
 w.bind(e.PLAY,()=>tell('play'))
 w.bind(e.PAUSE,()=>tell('pause'))
 w.bind(e.FINISH,()=>tell('end'))
 w.bind(e.ERROR,()=>tell('failed'))
 w.bind(e.PLAY_PROGRESS,p=>tell('time',p.currentPosition/1000))
 addEventListener('message',ev=>{
   if(ev.source!==parent||ev.origin!=='flow://home')return
   const {cmd,n}=ev.data
   if(cmd==='seek')w.seekTo(n*1000)
   if(cmd==='vol')w.setVolume(n)
   if(cmd==='toggle')w.toggle()
 })
}
