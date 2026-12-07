const fs=require('node:fs');
const path=require('node:path');
const root=__dirname;
const deps=process.env.TENFOLD_MODULES || (fs.existsSync(path.join(root,'node_modules/three'))?path.join(root,'node_modules'):path.resolve(root,'../museum-pages-fix/node_modules'));
const esbuild=require(path.join(deps,'esbuild'));
esbuild.buildSync({entryPoints:[path.join(root,'src/game.mjs')],bundle:true,write:false,format:'iife',platform:'browser',legalComments:'none',minify:true,nodePaths:[deps],target:['chrome105','safari16']}).outputFiles.forEach(result=>{
 const shell=fs.readFileSync(path.join(root,'src/shell.html'),'utf8');
 const bundle=result.text.replace(/<\/script/gi,'<\\/script');
 const license=fs.readFileSync(path.join(deps,'three/LICENSE'),'utf8').replace(/--/g,'—');
 fs.writeFileSync(path.join(root,'The Tenfold Realm.html'),shell.replace('/*BUNDLE*/',()=>bundle).replace('<!doctype html>','<!doctype html>\n<!-- Three.js bundled under MIT\n'+license+'\nOpenLife models: MIT\n'+fs.readFileSync(path.join(root,'OPENLIFE-LICENSE.txt'),'utf8').replace(/--/g,'—')+'\n-->'));
});
