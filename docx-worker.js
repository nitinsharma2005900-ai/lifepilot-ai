'use strict';
// Only selected WordprocessingML parts are decompressed. No files or relationships are opened.
const XML_LIMIT=2_000_000,NS='word/';
const fail=message=>{throw Error(message);};
function crc32(bytes){let crc=-1;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^-1)>>>0;}
self.onmessage=async({data:buffer})=>{try{
  const bytes=new Uint8Array(buffer),v=new DataView(buffer),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);let end=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){end=i;break;}
  if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))fail('Unsupported or damaged DOCX archive.');
  const count=u16(end+10),size=u32(end+12),offset=u32(end+16);
  if(!count||count>256||offset+size!==end)fail('DOCX archive exceeds the supported complexity.');
  const names=new Set(),selected=[];let pos=offset,total=0;
  for(let i=0;i<count;i++){
    if(pos+46>end||u32(pos)!==0x02014b50)fail('Damaged DOCX directory.');
    const flags=u16(pos+8),method=u16(pos+10),crc=u32(pos+16),packed=u32(pos+20),plain=u32(pos+24),length=u16(pos+28),extra=u16(pos+30),comment=u16(pos+32),local=u32(pos+42);
    if(pos+46+length+extra+comment>end)fail('Damaged DOCX entry.');
    const name=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(pos+46,pos+46+length));
    if(names.has(name)||name.includes('\\')||name.split('/').includes('..')||name.startsWith('/')||flags&1||u16(pos+34))fail('Encrypted or unsafe DOCX archive.');
    if(/vbaProject\.bin$/i.test(name))fail('Macro-enabled documents are not supported.');
    names.add(name);total+=plain;if(total>20_000_000)fail('Expanded DOCX exceeds the supported size.');
    if(name===NS+'document.xml'||/^word\/(header|footer)\d+\.xml$/.test(name)){
      if(plain>XML_LIMIT||plain>Math.max(1,packed)*200||![0,8].includes(method)||selected.length>=32)fail('DOCX text part exceeds safe extraction limits.');
      if(local+30>offset||u32(local)!==0x04034b50||u16(local+6)!==flags||u16(local+8)!==method)fail('Damaged DOCX local entry.');
      const start=local+30+u16(local+26)+u16(local+28);
      const localName=new TextDecoder().decode(bytes.subarray(local+30,local+30+u16(local+26)));
      if(localName!==name||start+packed>offset)fail('Invalid DOCX text boundaries.');
      selected.push({name,plain,crc,method,bytes:bytes.subarray(start,start+packed)});
    }
    pos+=46+length+extra+comment;
  }
  if(pos!==end||!names.has('[Content_Types].xml')||!selected.some(p=>p.name==='word/document.xml'))fail('Choose a valid Word .docx document.');
  selected.sort((a,b)=>(a.name.includes('header')?0:a.name==='word/document.xml'?1:2)-(b.name.includes('header')?0:b.name==='word/document.xml'?1:2));
  const parts=[];
  for(const entry of selected){
    let output=entry.bytes;
    if(entry.method===8){
      const reader=new Blob([entry.bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks=[];let length=0;
      while(true){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>XML_LIMIT||length>entry.plain){await reader.cancel();fail('Expanded DOCX text exceeds safe limits.');}chunks.push(value);}
      output=new Uint8Array(length);let cursor=0;for(const chunk of chunks){output.set(chunk,cursor);cursor+=chunk.length;}
    }
    if(output.length!==entry.plain||crc32(output)!==entry.crc)fail('DOCX text failed its integrity check.');
    parts.push(new TextDecoder('utf-8',{fatal:true}).decode(output));
  }
  self.postMessage({parts});
}catch(error){self.postMessage({error:error.message||'Could not extract DOCX text.'});}};
