const MAX_TEXT=50_000;
const abortError=()=>new DOMException('Import cancelled.','AbortError');
function check(signal){if(signal?.aborted)throw abortError();}
function clean(text){text=text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();if(!text)throw Error('No readable text found. Scanned PDFs need OCR first; paste the resulting text instead.');if(text.length>MAX_TEXT)throw Error('Extracted text exceeds 50,000 characters. Use a shorter resume.');return text;}
async function docx(buffer,signal){
  const parts=await new Promise((resolve,reject)=>{const worker=new Worker(new URL('./docx-worker.js',import.meta.url)),stop=()=>{worker.terminate();signal?.removeEventListener('abort',cancel);},cancel=()=>{stop();reject(abortError());};signal?.addEventListener('abort',cancel,{once:true});worker.onmessage=({data})=>{stop();data.error?reject(Error(data.error)):resolve(data.parts);};worker.onerror=()=>{stop();reject(Error('DOCX extraction failed. Try exporting plain text from Word.'));};worker.postMessage(buffer,[buffer]);});
  check(signal);
  return parts.map(xml=>{
    if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Document type declarations are not supported.');
    const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.querySelector('parsererror'))throw Error('Invalid Word document XML.');
    if(!['http://schemas.openxmlformats.org/wordprocessingml/2006/main','http://purl.oclc.org/ooxml/wordprocessingml/main'].includes(doc.documentElement.namespaceURI))throw Error('Unsupported Word document structure.');
    function text(node){if(node.nodeType!==1)return '';if(node.namespaceURI===doc.documentElement.namespaceURI){if(node.localName==='t')return node.textContent;if(node.localName==='tab')return '\t';if(['br','cr'].includes(node.localName))return '\n';if(node.localName==='del')return '';}return Array.from(node.children,text).join('')+(node.localName==='p'?'\n':'');}
    return text(doc.documentElement);
  }).join('\n');
}
async function pdf(buffer,signal,onProgress){
  const lib=await import('./assets/vendor/pdfjs/pdf.min.mjs');check(signal);
  lib.GlobalWorkerOptions.workerSrc=new URL('./assets/vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
  const task=lib.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,enableScripting:false,enableXfa:false,useWasm:false,disableFontFace:true,useSystemFonts:false,useWorkerFetch:false,stopAtErrors:true,verbosity:0});
  let password=false;task.onPassword=()=>{password=true;void task.destroy();};const cancel=()=>{void task.destroy();};signal?.addEventListener('abort',cancel,{once:true});
  try{
    const doc=await task.promise;check(signal);if(doc.numPages>50)throw Error('PDFs must contain no more than 50 pages.');
    let result='';for(let i=1;i<=doc.numPages;i++){check(signal);onProgress?.(`Reading PDF page ${i} of ${doc.numPages} locally…`);const page=await doc.getPage(i),content=await page.getTextContent();result+=content.items.map(t=>typeof t.str==='string'?t.str+(t.hasEOL?'\n':' '):'').join('')+'\n';page.cleanup();if(result.length>MAX_TEXT)throw Error('Extracted text exceeds 50,000 characters. Use a shorter resume.');}return result;
  }catch(error){check(signal);if(password)throw Error('Password-protected PDFs are not supported. Export an unlocked copy locally.');throw error;
  }finally{signal?.removeEventListener('abort',cancel);await task.destroy();}
}
export async function extractResume(file,{signal,onProgress}={}){
  check(signal);const ext=file.name.toLowerCase().split('.').pop();if(!['txt','pdf','docx'].includes(ext))throw Error('Choose a .txt, .pdf or .docx resume.');
  if(!file.size||file.size>(ext==='txt'?200_000:5_000_000))throw Error(ext==='txt'?'Text files must be smaller than 200 KB.':'Documents must be smaller than 5 MB.');
  const buffer=await file.arrayBuffer();check(signal);const bytes=new Uint8Array(buffer);
  if(ext==='pdf'&&new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')throw Error('This file is not a valid PDF.');
  if(ext==='docx'&&(bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4))throw Error('This file is not a valid DOCX archive.');
  onProgress?.('Extracting text on this device…');
  try{return clean(ext==='txt'?new TextDecoder('utf-8',{fatal:true}).decode(bytes):ext==='docx'?await docx(buffer,signal):await pdf(buffer,signal,onProgress));}
  catch(error){if(error.name==='AbortError')throw error;if(error instanceof TypeError)throw Error('This document uses an unsupported encoding or format. Export plain text and try again.');throw error;}
}
