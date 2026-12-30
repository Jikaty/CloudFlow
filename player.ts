import {mix,links} from './core.mjs'
export const api=window.flow
export let s={tracks:[],queue:[],index:0,volume:65,mode:'random',history:{},pos:0,likes:[]}
export let view={page:'Главная',query:'',dialog:'',notice:'',busy:false,playing:false,loaded:false,duration:0,serial:0,error:'',settings:{},widget:'',repeat:false}
export let map=new Map()
export const cur=()=>map.get(s.queue[s.index])
const audio=new Audio()
let recorded=false,timer,toast,revision=0,sub=()=>{},failed=0
export const subscribe=fn=>{sub=fn;return ()=>sub=()=>{}}
export const snapshot=()=>revision
export function update(props={}){
 Object.assign(view,props);revision++;sub()
}
export function save(props={}){
 Object.assign(s,props)
 if(props.tracks)map=new Map(s.tracks.map(t=>[t.id,t]))
 api.save(s).catch(e=>note('Не удалось сохранить библиотеку'))
 update()
}
export async function init(){
 let {state,settings}=await api.read()
 Object.assign(s,state);map=new Map(s.tracks.map(t=>[t.id,t]))
 audio.volume=s.volume/100
 update({settings,duration:cur()?.duration||0})
 api.track(row=>add([row]))
 api.siteError(note)
 api.key(k=>{if(k==='MediaPlayPause')toggle();if(k==='MediaTrackNext')move(1);if(k==='MediaTrackPrevious')move(-1)})
}
export function note(notice){clearTimeout(toast);update({notice});toast=setTimeout(()=>update({notice:''}),5500)}
export function go(page){update({page,dialog:'',query:''})}
export async function task(fn){
 if(view.busy)return
 update({busy:true})
 try{await fn()}catch(e){note(e.message.split('Error: ').pop())}
 finally{update({busy:false})}
}
export function add(rows){
 if(!rows)return
 if(!rows.length)return note('Не найдено треков. Проверь формат файлов или ссылки.')
 const m=new Map(map),old=m.size
 for(let r of rows)m.set(r.id,{...m.get(r.id),...r})
 save({tracks:[...m.values()]});go('Коллекция');note('Добавлено треков: '+(m.size-old)+' · В коллекции: '+m.size)
}
export const importKind=k=>task(async()=>add(await api.import(k)))
export const paste=str=>add(links(str))
export function like(id){save({likes:s.likes.includes(id)?s.likes.filter(x=>x!==id):[id,...s.likes]})}
export function remove(id){
 let idx=s.queue.indexOf(id),current=cur()?.id===id
 if(current)stop()
 let history={...s.history};delete history[id]
 save({tracks:s.tracks.filter(t=>t.id!==id),queue:s.queue.filter(x=>x!==id),index:current?0:s.index-Number(idx>=0&&idx<s.index),likes:s.likes.filter(x=>x!==id),history})
 if(current)save({queue:[],pos:0})
}
function send(cmd,n=0){document.querySelector('#widget')?.contentWindow.postMessage({cmd,n},'flow://bridge')}
function started(){
 clearTimeout(timer);failed=0
 if(!recorded&&cur()){
   recorded=true
   let id=cur().id
   s.history[id]={count:(s.history[id]?.count||0)+1,last:Date.now()}
   save()
 }
 update({playing:true,error:''})
}
function stop(){
 clearTimeout(timer);audio.pause();audio.removeAttribute('src');audio.load()
 update({loaded:false,playing:false,duration:0,widget:'',error:''})
}
function fail(){
 clearTimeout(timer)
 let error=cur()?.url?'Виджет недоступен. Проверь подключение или открой трек на сайте.':'Файл недоступен или формат не поддерживается.'
 update({playing:false,loaded:false,error});note(error)
 if(++failed<3&&s.index+1<s.queue.length)timer=setTimeout(()=>play(s.index+1),2500)
}
export function play(i,offset=0){
 stop();recorded=false
 save({index:i,pos:offset})
 let t=cur();if(!t)return
 let serial=view.serial+1
 update({serial,loaded:true,duration:t.duration||0})
 if(t.url){
  update({widget:'flow://bridge/widget.html#'+encodeURIComponent(JSON.stringify([t.url,s.volume]))})
  timer=setTimeout(fail,22000)
 }else{
   audio.src='flow://home/audio/'+t.id
   if(offset)audio.currentTime=offset
   audio.play().catch(e=>{if(serial===view.serial&&e.name!=='AbortError'&&view.loaded)fail()})
 }
}
function tick(time){
 let write=Math.floor(time/5)!==Math.floor(s.pos/5)
 s.pos=time
 if(write)api.position(time)
 update()
}
audio.onplaying=started
audio.ontimeupdate=()=>{if(audio.hasAttribute('src')&&view.loaded&&!cur()?.url)tick(audio.currentTime)}
audio.onpause=()=>{if(!cur()?.url&&audio.paused){update({playing:false});api.position(s.pos)}}
audio.ondurationchange=()=>{if(isFinite(audio.duration))update({duration:audio.duration})}
audio.onended=()=>move(1,true)
window.addEventListener('message',e=>{
 if(e.origin!=='flow://bridge'||!e.source||e.source!==document.querySelector('#widget')?.contentWindow)return
 let {type,value}=e.data
 if(type==='ready'){if(s.pos)send('seek',s.pos);send('vol',s.volume)}
 if(type==='failed'&&view.loaded)fail()
 if(type==='play')started()
 if(type==='pause')update({playing:false})
 if(type==='time'&&Number.isFinite(value))tick(value)
 if(type==='duration'&&Number.isFinite(value))update({duration:value})
 if(type==='end')move(1,true)
})
export function start(rows=s.tracks,shuffle=true,index=0){
 if(!rows.length)return update({dialog:'Добавить музыку'})
 let ids=rows.map(t=>t.id)
 s.queue=shuffle?mix(ids,s.mode,s.history):ids
 failed=0
 play(index)
}
export function move(d,auto=false){
 if(!cur())return
 if(auto&&view.repeat)return play(s.index)
 if(s.index+d>=s.queue.length){
   if(!auto)return note('Это последний трек в очереди')
   stop();save({pos:0,queue:[],index:0});return note('Очередь закончилась')
 }
 play(Math.max(0,s.index+d))
}
export function toggle(){
 if(!cur())return start()
 if(!view.loaded)return play(s.index,s.pos)
 if(cur().url)send('toggle')
 else if(audio.paused)audio.play().catch(fail)
 else audio.pause()
}
export function volume(n){audio.volume=n/100;send('vol',n);save({volume:n})}
export function seek(n){if(view.loaded){if(cur()?.url)send('seek',n);else audio.currentTime=n}tick(n);api.position(n)}
export function reshuffle(){save({queue:[...s.queue.slice(0,s.index+1),...mix(s.queue.slice(s.index+1),s.mode,s.history)]});note('Остаток очереди перемешан')}
export function reorder(a,b){
 if(a<=s.index||b<=s.index||a>=s.queue.length||b>=s.queue.length)return
 let q=s.queue.slice();q.splice(b,0,...q.splice(a,1));save({queue:q})
}

