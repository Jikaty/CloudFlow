const es=require('esbuild'),fs=require('fs')
fs.mkdirSync('app',{recursive:true})
for(const f of ['index.html','widget.html','widget.js','preload.cjs','icon.png','wave.png'])if(fs.existsSync(f))fs.copyFileSync(f,'app/'+f)
fs.writeFileSync('app/package.json',JSON.stringify({name:'cloudflow',productName:'CloudFlow',version:'0.9.4',main:'main.cjs'}))
es.buildSync({entryPoints:['ui.tsx'],bundle:true,minify:true,legalComments:'eof',outfile:'app/ui.js',loader:{'.woff2':'file'},define:{'process.env.NODE_ENV':'"production"'}})
es.buildSync({entryPoints:['main.ts'],platform:'node',bundle:true,external:['electron'],outfile:'app/main.cjs'})
es.buildSync({entryPoints:['metadata.mjs'],platform:'node',bundle:true,format:'esm',banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},outfile:'app/metadata.mjs'})







