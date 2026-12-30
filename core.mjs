export function links(text) {
  let found=new Map()
  for(let m of text.replaceAll('\\/','/').matchAll(/https?:\/\/(?:(?:www|m)\.)?soundcloud\.com\/([a-z0-9_-]+)\/([a-z0-9_-]+)(?=[\s"'<>?#/,)]|$)/ig)){
    let [,user,name]=m
    if(/^(sets|likes|followers|following|tracks|reposts|popular-tracks|albums|comments|spotlight)$/i.test(name)||/^(discover|you|search|pages|stations|charts)$/i.test(user))continue
    let url='https://soundcloud.com/'+user.toLowerCase()+'/'+name.toLowerCase()
    found.set(url,{id:url,title:name.replaceAll('-',' '),artist:user,url})
  }
  return [...found.values()]
}
export function mix(list,mode,history,random=Math.random){
  let a=[...new Set(list)]
  if(mode==='smart'){
    let weights=new Map(a.map(id=>{
      let h=history[id], days=h?(Date.now()-h.last)/86400000:Infinity
      let w=(!h?2:days>30?1.8:days>7?1.3:days<1?.2:1)/Math.sqrt(1+(h?.count||0))
      return [id,-Math.log(1-random())/w]
    }))
    return a.sort((x,y)=>weights.get(x)-weights.get(y))
  }
  for(let i=a.length-1;i>0;i--){
    let j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
export function proxy(p){
  if(['direct','system'].includes(p.mode))return {mode:p.mode}
  if(!['http','socks5'].includes(p.mode)||!/^([a-z0-9_-]+\.)*[a-z0-9_-]+$/i.test(p.host)||!Number.isInteger(+p.port)||+p.port<1||+p.port>65535)throw Error('Проверь адрес и порт прокси')
  return {mode:'fixed_servers',proxyRules:p.mode+'://'+p.host+':'+Number(p.port)}
}
export async function collect(api,profile,head=null){
  let path='/me/likes/tracks'
  if(profile){
    let name=profile.trim().replace(/^https:\/\/(?:www\.)?soundcloud\.com\//,'').replace(/\/(likes)?\/?$/,'')
    if(!/^[a-z0-9_-]+$/i.test(name))throw Error('Укажи адрес профиля SoundCloud')
    let user=await api('/resolve?url='+encodeURIComponent('https://soundcloud.com/'+name))
    if(!user.urn&&!user.id)throw Error('Профиль не найден')
    path='/users/'+encodeURIComponent(user.urn||user.id)+'/likes/tracks'
  }
  let next=path+'?linked_partitioning=true&limit=200', seen=new Set(), tracks=new Map()
  while(next){
    const u=new URL(next,'https://api.soundcloud.com')
    if(u.origin!=='https://api.soundcloud.com'||seen.has(u.href))throw Error('Некорректная ссылка следующей страницы')
    seen.add(u.href)
    let obj=await api(u.pathname+u.search)
    if(head&&seen.size===1&&head(obj))return null
    for(let item of obj.collection??obj){
      let t=item.track||item, row=links(t.permalink_url||'')[0]
      if(row&&t.sharing!=='private')tracks.set(row.id,{...row,urn:t.urn||(t.id?"soundcloud:tracks:"+t.id:undefined),artist:t.user?.username||row.artist,title:t.title||row.title,...(typeof t.downloadable==="boolean"?{downloadable:t.downloadable}:{}),duration:t.duration/1000})
    }
    next=obj.next_href
  }
  return [...tracks.values()]
}
