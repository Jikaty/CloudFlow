const {_electron}=require('playwright-core')
const launch=_electron.launch.bind(_electron)
_electron.launch=async options=>{
 const instance=await launch(options)
 await instance.evaluate(({session})=>{
  const ses=session.defaultSession,orig=ses.fetch.bind(ses)
  ses.fetch=(u,o)=>String(u).startsWith('https://soundcloud.com/oembed?')?Promise.resolve(new Response(null,{status:404})):orig(u,o)
 })
 return instance
}
