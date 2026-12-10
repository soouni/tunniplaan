import fs from 'node:fs';
import {createHash} from 'node:crypto';import {build} from 'esbuild';
const workerText={name:'worker-text',setup(b){b.onLoad({filter:/pdf\.worker\.min\.mjs$/},args=>({contents:fs.readFileSync(args.path,'utf8'),loader:'text'}))}};
await build({entryPoints:['export.mjs'],outfile:'export-built.mjs',bundle:true,platform:'node',format:'esm',loader:{'.html':'text'}});
const {exportHTML}=await import('./export-built.mjs?build='+Date.now());
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',exportHTML(JSON.parse(fs.readFileSync('initial.json'))));
const bundled=await build({entryPoints:['editor.mjs'],bundle:true,minify:true,format:'iife',target:'es2022',platform:'browser',write:false,loader:{'.html':'text'},plugins:[workerText],external:['node:*'],legalComments:'inline'});
let html=fs.readFileSync('editor.html','utf8').replace('/*BASE_CSS*/',fs.readFileSync('base.css','utf8')).replace('/*EDITOR_SCRIPT*/',()=>bundled.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync('dist/uuenda.html',html);fs.copyFileSync('node_modules/pdfjs-dist/LICENSE','dist/PDFJS-LICENSE.txt');fs.writeFileSync('dist/.nojekyll','');
console.log('Built index.html and uuenda.html (all code bundled, no CDN).');

// Include the admin application in build output; never overwrite the existing public page.
fs.copyFileSync('base.css','dist/base.css');
fs.cpSync('admin','dist/admin',{recursive:true,filter:p=>!p.endsWith('.test.mjs')});
// The integrated editor is the administrator entry point. Keep the original offline editor available separately.
const classEditorHash=createHash('sha256').update(fs.readFileSync('admin/class-ui.mjs')).digest('hex').slice(0,12);
const lessonModelHash=createHash('sha256').update(fs.readFileSync('admin/lesson-model.mjs')).digest('hex').slice(0,12);
const adminEditor=fs.readFileSync('admin/teacher-ui.mjs','utf8')
  .replace('./class-ui.mjs', './class-ui.mjs?v='+classEditorHash)
  .replace('./lesson-model.mjs', './lesson-model.mjs?v='+lessonModelHash);
const adminEditorHash=createHash('sha256').update(adminEditor).digest('hex').slice(0,12);
fs.writeFileSync('dist/admin/teacher-ui.mjs',adminEditor);
const adminNavHash=createHash('sha256').update(fs.readFileSync('admin/haldus.mjs')).digest('hex').slice(0,12);
const adminStyleHash=createHash('sha256').update(fs.readFileSync('admin/haldus.css')).digest('hex').slice(0,12);
const adminPage=fs.readFileSync('admin/mustandid.html','utf8')
  .replace('./teacher-ui.mjs', './teacher-ui.mjs?v='+adminEditorHash)
  .replace('./haldus.mjs', './haldus.mjs?v='+adminNavHash)
  .replace('./haldus.css', './haldus.css?v='+adminStyleHash);
fs.writeFileSync('dist/admin/index.html',adminPage);
fs.writeFileSync('dist/admin/mustandid.html',adminPage);
await build({entryPoints:['admin/pdf-reader.mjs'],outfile:'dist/admin/pdf-reader-built.mjs',bundle:true,minify:true,format:'esm',target:'es2022',platform:'browser',plugins:[workerText],external:['node:*'],legalComments:'inline'});

// Preserve the maintained teacher-coloured public timetable, not the legacy export template.
const publicSource=fs.readFileSync('index.html','utf8');
const scriptStart=publicSource.indexOf('<script>\nconst planData=');
if(scriptStart<0)throw Error('Avaliku tunniplaani mallist puudub rakenduse skript.');
fs.writeFileSync('dist/index.html',publicSource.slice(0,scriptStart)+'<script type="module" src="./admin/public-ui.mjs"></script></body></html>');
fs.copyFileSync('teacher-colors.json','dist/teacher-colors.json');
fs.copyFileSync('varviproov.html','dist/varviproov.html');
