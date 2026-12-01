import {getDocument,GlobalWorkerOptions,OPS} from 'pdfjs-dist/build/pdf.mjs';
import workerSource from 'pdfjs-dist/build/pdf.worker.min.mjs';
import {importDocument} from '../src/pdf-import.mjs';
export async function readPDF(file){
 if(file.size>10*1024*1024)throw Error('PDF võib olla kuni 10 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('Vigane PDF.');
 const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));GlobalWorkerOptions.workerSrc=url;
 let task,timer;try{task=getDocument({data:bytes,isEvalSupported:false,enableXfa:false,stopAtErrors:true});task.onPassword=()=>{void task.destroy();};return await Promise.race([(async()=>importDocument(await task.promise,OPS))(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('PDF-i lugemise ajalimiit ületatud.')),60000);})]);}finally{clearTimeout(timer);try{await task?.destroy();}finally{URL.revokeObjectURL(url);}}
}
