/* Bộ chuyển đổi tệp chạy hoàn toàn trong trình duyệt – Đồ Nghề Số */
(()=>{'use strict';
const J='https://cdn.jsdelivr.net/npm/';
const LIB={
 pdfjs:J+'pdfjs-dist@3.11.174/build/pdf.min.js',jszip:J+'jszip@3.10.1/dist/jszip.min.js',
 jspdf:J+'jspdf@4.2.1/dist/jspdf.umd.min.js',h2c:J+'html2canvas@1.4.1/dist/html2canvas.min.js',
 docx:J+'docx-preview@0.3.5/dist/docx-preview.min.js',xlsx:'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
 pptx:J+'pptxgenjs@3.12.0/dist/pptxgen.bundle.js',heic:J+'heic2any@0.0.4/dist/heic2any.min.js',
 ocr:J+'tesseract.js@5.1.1/dist/tesseract.min.js'};
const loading={};
function need(...k){return k.reduce((p,n)=>p.then(()=>loading[n]||(loading[n]=new Promise((ok,no)=>{
 const s=document.createElement('script');s.src=LIB[n];s.onload=()=>ok();
 s.onerror=()=>{delete loading[n];s.remove();no(new UserError('Chưa tải được thư viện xử lý. Hãy kiểm tra mạng rồi thử lại.'))};document.head.append(s)}))),Promise.resolve())}
class UserError extends Error{}

/* ---------- tiện ích chung ---------- */
const base=f=>f.name.replace(/\.[^.]+$/,'')||'tep';
const xml=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const toBlob=(c,t='image/png',q=.92)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new UserError('Ảnh quá lớn, trình duyệt không xuất được.')),t,q));
const tick=()=>new Promise(r=>setTimeout(r));
const white=c=>{const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);return g};
const fit=(w,h,max=16e6)=>Math.min(1,Math.sqrt(max/(w*h)));
const zipBlob=(z,type)=>z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:type||'application/zip'});
const MIME={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',epub:'application/epub+zip'};

/* ---------- đọc PDF ---------- */
async function openPdf(file){
 await need('pdfjs');const v=J+'pdfjs-dist@3.11.174/';
 pdfjsLib.GlobalWorkerOptions.workerSrc=v+'build/pdf.worker.min.js';
 const task=pdfjsLib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,fontExtraProperties:true,cMapUrl:v+'cmaps/',cMapPacked:true,standardFontDataUrl:v+'standard_fonts/'});
 task.onPassword=(update,reason)=>{const p=prompt(reason===2?'Mật khẩu chưa đúng. Nhập lại:':`${file.name} có mật khẩu. Nhập mật khẩu:`);
  p===null?task.destroy():update(p)};
 try{return await task.promise}catch(e){throw new UserError(/password|destroyed/i.test(e.name+e.message)?'PDF được khoá bằng mật khẩu.':'Không đọc được PDF. Tệp có thể bị hỏng.')}
}
function pageList(text,n){
 text=(text||'').trim();if(!text)return Array.from({length:n},(_,i)=>i+1);
 const s=new Set();for(const part of text.split(/[,;]+/)){const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if(!m)throw new UserError('Số trang không hợp lệ. Ví dụ đúng: 1-3, 5');
  const a=+m[1],b=+(m[2]||m[1]);if(a<1||b<a||a>n)throw new UserError(`PDF chỉ có ${n} trang.`);
  for(let i=a;i<=Math.min(b,n);i++)s.add(i)}
 return[...s].sort((a,b)=>a-b)}
async function renderPage(page,dpi){
 let v=page.getViewport({scale:dpi/72});const k=fit(v.width,v.height);if(k<1)v=page.getViewport({scale:dpi/72*k});
 const c=canvas(v.width,v.height);await page.render({canvasContext:white(c),viewport:v,intent:'print'}).promise;return c}
/* Gom chữ thành dòng; mỗi dòng gồm các đoạn (cột) cách nhau bởi khoảng trống lớn */
async function pageLines(page){
 const vp=page.getViewport({scale:1}),tc=await page.getTextContent();
 const items=tc.items.filter(t=>t.str&&t.str.trim()).map(t=>{const m=pdfjsLib.Util.transform(vp.transform,t.transform),size=Math.hypot(m[2],m[3])||10;
  return{s:t.str,x:m[4],y:m[5],w:t.width,size}}).sort((a,b)=>a.y-b.y||a.x-b.x);
 const rows=[];for(const it of items){const r=rows[rows.length-1];
  if(r&&Math.abs(it.y-r.y)<=Math.max(2,Math.min(it.size,r.size)*.45))r.items.push(it);else rows.push({y:it.y,size:it.size,items:[it]})}
 return{w:vp.width,h:vp.height,lines:rows.map(r=>{r.items.sort((a,b)=>a.x-b.x);const seg=[];
  for(const it of r.items){const last=seg[seg.length-1],gap=last?it.x-last.end:0;
   if(!last||gap>it.size*1.2)seg.push({x:it.x,end:it.x+it.w,s:it.s});
   else{if(gap>it.size*.17&&!/\s$/.test(last.s)&&!/^\s/.test(it.s))last.s+=' ';last.s+=it.s;last.end=Math.max(last.end,it.x+it.w)}}
  seg.forEach(s=>s.s=s.s.normalize('NFC').trim());
  const size=Math.max(...r.items.map(i=>i.size));
  return{y:r.y,size,seg,x:seg[0].x,end:seg[seg.length-1].end,text:seg.map(s=>s.s).join('\t')}})}}

/* ---------- OCR ---------- */
async function ocrWorker(lang,progress){
 await need('ocr');
 try{return await Tesseract.createWorker(lang.split('+'),1,{logger:m=>m.status==='recognizing text'&&progress(`Đang nhận dạng chữ ${Math.round(m.progress*100)}%`)})}
 catch(e){console.error(e);throw new UserError('Chưa tải được bộ nhận dạng chữ. Hãy kiểm tra mạng rồi thử lại.')}}

/* ---------- ghi Word ---------- */
const W='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const HEAD='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const wPara=(text,{size=11,bold=false,center=false}={})=>`<w:p><w:pPr><w:spacing w:after="100"/>${center?'<w:jc w:val="center"/>':''}</w:pPr><w:r><w:rPr>${bold?'<w:b/>':''}<w:sz w:val="${Math.round(Math.min(72,Math.max(7,size))*2)}"/></w:rPr>${String(text).split('\t').map(t=>`<w:t xml:space="preserve">${xml(t)}</w:t>`).join('<w:tab/>')}</w:r></w:p>`;
const wTable=rows=>{const n=Math.max(...rows.map(r=>r.length)),w=Math.floor(9600/n),b=['top','left','bottom','right','insideH','insideV'].map(s=>`<w:${s} w:val="single" w:sz="4" w:color="999999"/>`).join('');
 return`<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${b}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${w}"/>`.repeat(n)}</w:tblGrid>${rows.map(r=>`<w:tr>${Array.from({length:n},(_,i)=>`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr>${wPara(r[i]||'',{size:10})}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`};
async function makeDocx(pages){ /* pages: [{w,h (pt), body, image?:Blob}] */
 await need('jszip');const z=new JSZip(),rels=[];let body='';
 pages.forEach((p,i)=>{const tw=Math.round(p.w*20),th=Math.round(p.h*20),mar=p.image?0:1000;
  let inner=p.body||'';
  if(p.image){const id='img'+(i+1),cx=Math.round(p.w*12700*.995),cy=Math.round(p.h*12700*.99),ext=p.image.type==='image/png'?'png':'jpg';
   z.file(`word/media/${id}.${ext}`,p.image);rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${id}.${ext}"/>`);
   inner=`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${i+1}" name="${id}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${i+1}" name="${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`}
  const sect=`<w:sectPr><w:pgSz w:w="${tw}" w:h="${th}"${tw>th?' w:orient="landscape"':''}/><w:pgMar w:top="${mar}" w:right="${mar}" w:bottom="${mar}" w:left="${mar}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
  body+=inner+(i<pages.length-1?`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${sect}</w:pPr></w:p>`:sect)});
 z.file('[Content_Types].xml',HEAD+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 z.file('_rels/.rels',HEAD+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 z.file('word/_rels/document.xml.rels',HEAD+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
 z.file('word/document.xml',HEAD+`<w:document ${W}><w:body>${body}</w:body></w:document>`);
 return zipBlob(z,MIME.docx)}

/* ---------- PDF → ... ---------- */
function flowBody(info){
 const sizes=info.lines.map(l=>l.size).sort((a,b)=>a-b),med=sizes[sizes.length>>1]||11,right=Math.max(0,...info.lines.map(l=>l.end));
 let out='',par=null,table=[];
 const flushP=()=>{if(par)out+=wPara(par.text,par);par=null},flushT=()=>{if(table.length>1)out+=wTable(table);else if(table.length)out+=wPara(table[0].join('\t'),{size:med});table=[]};
 let prev=null;
 for(const l of info.lines){
  if(l.seg.length>1){flushP();if(table.length&&table[0].length!==l.seg.length)flushT();table.push(l.seg.map(s=>s.s));prev=l;continue}
  flushT();const head=l.size>med*1.2,center=Math.abs((l.x+l.end)/2-info.w/2)<8&&l.x>info.w*.18;
  const join=par&&prev&&!head&&!center&&Math.abs(l.size-prev.size)<1&&l.y-prev.y<l.size*1.75&&prev.end>right-l.size*4&&!/^\s*([-•*+]|\d+[.)]|[a-zđ][.)])\s/i.test(l.text);
  if(join)par.text+=' '+l.text;else{flushP();par={text:l.text,size:l.size,bold:head,center}}prev=l}
 flushP();flushT();return out}
async function pdfWord(files,o,progress){
 const out=[],notes=[];let worker;
 try{for(const f of files){const pdf=await openPdf(f),pages=[];let scanned=0,used=0;
  for(const n of pageList(o.pages,pdf.numPages)){progress(`${f.name}: trang ${n}/${pdf.numPages}`);const page=await pdf.getPage(n),info=await pageLines(page);
   if(o.mode==='image'){const c=await renderPage(page,150);pages.push({w:info.w,h:info.h,image:await toBlob(c,'image/jpeg')});continue}
   let body=flowBody(info);
   if(!info.lines.length){scanned++;if(o.ocr){used++;worker=worker||await ocrWorker('vie+eng',progress);const c=await renderPage(page,200),{data}=await worker.recognize(c);
     body=data.text.split(/\n{2,}/).filter(s=>s.trim()).map(s=>wPara(s.replace(/\n/g,' ').normalize('NFC'))).join('')}}
   pages.push({w:info.w,h:info.h,body})}
  if(o.mode!=='image'&&scanned===pages.length&&!used)throw new UserError('PDF này là bản scan. Hãy bật "Nhận dạng chữ (OCR)".');
  if(used)notes.push('Trang scan được đọc bằng OCR, hãy soát lại chính tả.');
  out.push({name:base(f)+'.docx',blob:await makeDocx(pages)});await pdf.destroy()}}
 finally{await worker?.terminate()}
 return{out,notes}}
async function pdfImages(files,o,progress,type){
 const out=[];for(const f of files){const pdf=await openPdf(f),list=pageList(o.pages,pdf.numPages);
  for(const n of list){progress(`${f.name}: trang ${n}/${pdf.numPages}`);const c=await renderPage(await pdf.getPage(n),+o.dpi||150);
   out.push({name:`${base(f)}${pdf.numPages>1?'-trang-'+n:''}.${type}`,blob:await toBlob(c,type==='png'?'image/png':'image/jpeg',(+o.quality||90)/100)});c.width=c.height=1}
  await pdf.destroy()}return{out}}
async function pdfPptx(files,o,progress){
 await need('jszip','pptx');const out=[],notes=[];
 for(const f of files){const pdf=await openPdf(f),list=pageList(o.pages,pdf.numPages),p=new PptxGenJS();
  const first=(await pdf.getPage(list[0])).getViewport({scale:1}),sw=first.width/72,sh=first.height/72;p.defineLayout({name:'PDF',width:sw,height:sh});p.layout='PDF';
  let empty=0;
  for(const n of list){progress(`${f.name}: trang ${n}/${pdf.numPages}`);const page=await pdf.getPage(n),s=p.addSlide(),info=await pageLines(page),k=Math.min(sw/info.w,sh/info.h),dx=(sw-info.w*k)/2,dy=(sh-info.h*k)/2;
   if(o.mode==='text'){if(!info.lines.length)empty++;for(const l of info.lines)for(const g of l.seg)s.addText(g.s,{x:dx+g.x*k,y:dy+(l.y-l.size)*k,w:Math.min(sw,(g.end-g.x)*k*1.08+.15),h:l.size*1.35*k,fontSize:+(l.size*k*72*.98).toFixed(1),margin:0,fontFace:'Arial',color:'111111',valign:'middle',wrap:false})}
   else{const c=await renderPage(page,150);s.addImage({data:c.toDataURL('image/jpeg',.92),x:dx,y:dy,w:info.w*k,h:info.h*k})}}
  if(empty)notes.push(`${empty} trang không có chữ (bản scan) nên để trống. Hãy chọn kiểu "Giữ nguyên hình dạng".`);
  out.push({name:base(f)+'.pptx',blob:await p.write({outputType:'blob'})});await pdf.destroy()}
 return{out,notes}}
function cellValue(s){
 if(/^-?(0|[1-9]\d{0,14})$/.test(s))return+s;
 if(/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s))return+s.replace(/\./g,'').replace(',','.');
 if(/^-?(0|[1-9]\d*),\d+$/.test(s))return+s.replace(',','.');return s}
async function pdfExcel(files,o,progress){
 await need('xlsx');const out=[];
 for(const f of files){const pdf=await openPdf(f),wb=XLSX.utils.book_new();let found=0,all=[];
  const add=(rows,name)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=Array.from({length:Math.max(1,...rows.map(r=>r.length))},(_,i)=>({wch:Math.min(60,Math.max(8,...rows.map(r=>String(r[i]??'').length+2)))}));XLSX.utils.book_append_sheet(wb,ws,name)};
  for(const n of pageList(o.pages,pdf.numPages)){progress(`${f.name}: trang ${n}/${pdf.numPages}`);const{lines}=await pageLines(await pdf.getPage(n));
   const table=lines.filter(l=>l.seg.length>1),src=table.length?table:lines,cols=[];
   for(const x of src.flatMap(l=>l.seg.map(s=>s.x)).sort((a,b)=>a-b)){const c=cols[cols.length-1];if(c&&x-c.last<14)c.last=x;else cols.push({x,last:x})}
   const rows=lines.map(l=>{const r=[];for(const s of l.seg){let i=0;while(i+1<cols.length&&s.x>=cols[i+1].x-4)i++;const v=o.numbers?cellValue(s.s):s.s;r[i]=r[i]===undefined?v:r[i]+' '+s.s}return Array.from(r,v=>v??'')});
   found+=rows.length;if(o.one)all.push(...rows,[]);else add(rows.length?rows:[['(Trang không có chữ)']],'Trang '+n)}
  if(!found)throw new UserError('Không thấy chữ trong PDF. Bản scan cần chuyển sang Word bằng OCR trước.');
  if(o.one)add(all,'Dữ liệu');
  out.push({name:base(f)+'.xlsx',blob:new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})])});await pdf.destroy()}
 return{out,notes:['Cột được đoán theo vị trí chữ. Ô gộp hoặc bảng phức tạp cần chỉnh lại.']}}
async function pdfTxt(files,o,progress){
 const out=[],notes=[];let worker;
 try{for(const f of files){const pdf=await openPdf(f),all=[];let empty=0;
  for(const n of pageList(o.pages,pdf.numPages)){progress(`${f.name}: trang ${n}/${pdf.numPages}`);const page=await pdf.getPage(n),{lines}=await pageLines(page);
   if(!lines.length&&o.ocr){worker=worker||await ocrWorker('vie+eng',progress);all.push((await worker.recognize(await renderPage(page,200))).data.text.trim().normalize('NFC'))}
   else{if(!lines.length)empty++;all.push(lines.map(l=>l.text).join('\n'))}}
  if(!all.join('').trim())throw new UserError('Không thấy chữ trong PDF. Hãy bật "Nhận dạng chữ (OCR)".');
  if(empty)notes.push(`${empty} trang scan bị bỏ trống. Bật OCR để đọc.`);
  out.push({name:base(f)+'.txt',blob:new Blob(['\ufeff'+all.join('\n\n')],{type:'text/plain;charset=utf-8'})});await pdf.destroy()}}
 finally{await worker?.terminate()}
 return{out,notes}}
async function pdfEpub(files,o,progress){
 await need('jszip');const out=[],notes=[];
 for(const f of files){const pdf=await openPdf(f),z=new JSZip(),ch=[];let empty=0;
  z.file('mimetype','application/epub+zip',{compression:'STORE'});
  z.file('META-INF/container.xml','<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  const doc=(t,b)=>`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="vi"><head><title>${xml(t)}</title></head><body>${b}</body></html>`;
  const images=[];
  for(const n of pageList(o.pages,pdf.numPages)){progress(`${f.name}: trang ${n}/${pdf.numPages}`);const page=await pdf.getPage(n),info=await pageLines(page);let body;
   if(info.lines.length){const right=Math.max(...info.lines.map(l=>l.end));let ps=[],prev;for(const l of info.lines){if(prev&&l.y-prev.y<l.size*1.75&&prev.end>right-l.size*4)ps[ps.length-1]+=' '+l.text;else ps.push(l.text);prev=l}body=ps.map(p=>`<p>${xml(p)}</p>`).join('')}
   else{empty++;const name=`p${n}.jpg`;z.file('OEBPS/'+name,await toBlob(await renderPage(page,120),'image/jpeg'));images.push(name);body=`<p><img src="${name}" alt="Trang ${n}" style="max-width:100%"/></p>`}
   z.file(`OEBPS/c${n}.xhtml`,doc('Trang '+n,body));ch.push(n)}
  const title=xml(base(f)),uid='urn:uuid:'+(crypto.randomUUID?.()||Date.now());
  z.file('OEBPS/nav.xhtml',doc(base(f),`<nav epub:type="toc"><h1>Mục lục</h1><ol>${ch.map(n=>`<li><a href="c${n}.xhtml">Trang ${n}</a></li>`).join('')}</ol></nav>`));
  z.file('OEBPS/book.opf',`<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${uid}</dc:identifier><dc:title>${title}</dc:title><dc:language>vi</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0,19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${ch.map(n=>`<item id="c${n}" href="c${n}.xhtml" media-type="application/xhtml+xml"/>`).join('')}${images.map((n,i)=>`<item id="i${i}" href="${n}" media-type="image/jpeg"/>`).join('')}</manifest><spine>${ch.map(n=>`<itemref idref="c${n}"/>`).join('')}</spine></package>`);
  if(empty)notes.push(`${empty} trang không có chữ được đưa vào dạng hình.`);
  out.push({name:base(f)+'.epub',blob:await zipBlob(z,MIME.epub)});await pdf.destroy()}
 return{out,notes}}
async function pdfSvg(files,o,progress){
 const out=[];for(const f of files){const pdf=await openPdf(f);
  for(const n of pageList(o.pages,pdf.numPages)){progress(`${f.name}: trang ${n}/${pdf.numPages}`);const page=await pdf.getPage(n),g=new pdfjsLib.SVGGraphics(page.commonObjs,page.objs,true);g.embedFonts=true;
   const svg=await g.getSVG(await page.getOperatorList(),page.getViewport({scale:1}));
   let s=new XMLSerializer().serializeToString(svg).replace(/<(\/?)svg:/g,'<$1');if(!/^<svg[^>]*xmlns="http:\/\/www.w3.org\/2000\/svg"/.test(s))s=s.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');s=s.replace(/ xmlns:svg="[^"]*"/g,'');
   out.push({name:`${base(f)}${pdf.numPages>1?'-trang-'+n:''}.svg`,blob:new Blob([s],{type:'image/svg+xml'})})}
  await pdf.destroy()}return{out}}
async function pdfDxf(files,o,progress){
 const out=[],notes=[];
 for(const f of files){const pdf=await openPdf(f),list=pageList(o.pages,pdf.numPages);
  for(const n of list){progress(`${f.name}: trang ${n}/${pdf.numPages}`);const page=await pdf.getPage(n),ops=await page.getOperatorList(),O=pdfjsLib.OPS,U=pdfjsLib.Util;
   const mm=25.4/72,E=[];let m=[1,0,0,1,0,0],stack=[],path=[],count=0;
   const P=(x,y)=>{const p=U.applyTransform([x,y],m);return[p[0]*mm,p[1]*mm]},g=(c,v)=>E.push(c,v),num=v=>+v.toFixed(4);
   const line=(a,b)=>{g(0,'LINE');g(8,'NET');g(10,num(a[0]));g(20,num(a[1]));g(11,num(b[0]));g(21,num(b[1]));count++};
   const paint=new Set([O.stroke,O.closeStroke,O.fill,O.eoFill,O.fillStroke,O.eoFillStroke,O.closeFillStroke,O.closeEOFillStroke]);
   for(let i=0;i<ops.fnArray.length;i++){const fn=ops.fnArray[i],a=ops.argsArray[i];
    if(fn===O.save)stack.push(m);else if(fn===O.restore)m=stack.pop()||m;else if(fn===O.transform)m=U.transform(m,a);
    else if(fn===O.paintFormXObjectBegin){stack.push(m);if(a[0])m=U.transform(m,a[0])}else if(fn===O.paintFormXObjectEnd)m=stack.pop()||m;
    else if(fn===O.constructPath){const[cmd,d]=a;let k=0,cur=[0,0],start=[0,0];
     const bez=(c1,c2,end)=>{let q=cur;for(let t=1;t<=16;t++){const u=t/16,v=1-u,p=[0,1].map(j=>v*v*v*cur[j]+3*v*v*u*c1[j]+3*v*u*u*c2[j]+u*u*u*end[j]);path.push([q,p]);q=p}cur=end};
     for(const c of cmd){if(c===O.moveTo){cur=start=P(d[k++],d[k++])}else if(c===O.lineTo){const p=P(d[k++],d[k++]);path.push([cur,p]);cur=p}
      else if(c===O.curveTo){const c1=P(d[k++],d[k++]),c2=P(d[k++],d[k++]);bez(c1,c2,P(d[k++],d[k++]))}
      else if(c===O.curveTo2){const c2=P(d[k++],d[k++]);bez(cur,c2,P(d[k++],d[k++]))}
      else if(c===O.curveTo3){const c1=P(d[k++],d[k++]),e=P(d[k++],d[k++]);bez(c1,e,e)}
      else if(c===O.closePath){path.push([cur,start]);cur=start}
      else if(c===O.rectangle){const x=d[k++],y=d[k++],w=d[k++],h=d[k++],q=[P(x,y),P(x+w,y),P(x+w,y+h),P(x,y+h)];q.forEach((p,j)=>path.push([p,q[(j+1)%4]]));cur=start=q[0]}}}
    else if(paint.has(fn)){path.forEach(s=>line(...s));path=[]}else if(fn===O.endPath)path=[]}
   for(const t of(await page.getTextContent()).items){if(!t.str?.trim())continue;const[a,b,,d,x,y]=t.transform,c=t.transform[2];
    g(0,'TEXT');g(8,'CHU');g(10,num(x*mm));g(20,num(y*mm));g(40,num((Math.hypot(c,d)||10)*mm*.72));g(1,[...t.str.normalize('NFC')].map(ch=>ch.charCodeAt(0)<127?ch:'\\U+'+ch.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')).join(''));g(50,num(Math.atan2(b,a)*180/Math.PI));count++}
   if(!count)throw new UserError(`Trang ${n} không có nét vẽ hay chữ (chỉ là ảnh), không thể tạo DXF.`);
   const dxf=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1009','0','ENDSEC','0','SECTION','2','ENTITIES',...E,'0','ENDSEC','0','EOF'].join('\r\n');
   out.push({name:`${base(f)}${pdf.numPages>1?'-trang-'+n:''}.dxf`,blob:new Blob([dxf],{type:'application/dxf'})})}
  await pdf.destroy()}
 notes.push('Đơn vị mm theo khổ giấy PDF. Đường cong được chia thành đoạn thẳng; ảnh trong PDF không được đưa vào.');
 return{out,notes}}

/* ---------- tạo PDF từ canvas ---------- */
async function pdfMaker(){
 await need('jspdf');let doc;
 return{add(c,w,h,x=0,y=0,iw=w,ih=h){const o=w>h?'l':'p';if(!doc)doc=new jspdf.jsPDF({unit:'pt',format:[w,h],orientation:o,compress:true});else doc.addPage([w,h],o);
   doc.addImage(c.toDataURL('image/jpeg',.92),'JPEG',x,y,iw,ih)},blob:()=>doc.output('blob'),get pages(){return doc?doc.getNumberOfPages():0}}}
/* cắt canvas dài thành các trang, ưu tiên cắt ở hàng trống để không đứt dòng chữ */
function slice(pdf,src,w,h,margin=0){
 const iw=w-margin*2,k=src.width/iw,pageH=Math.floor((h-margin*2)*k),g=src.getContext('2d',{willReadFrequently:true});let y=0;
 while(y<src.height-2){let cut=Math.min(src.height,y+pageH);
  if(cut<src.height){const from=Math.floor(y+pageH*.8),d=g.getImageData(0,from,src.width,cut-from).data,W4=src.width*4;
   for(let r=cut-from-1;r>=0;r--){let same=true;for(let x=4;x<W4;x+=8){const i=r*W4+x;if(Math.abs(d[i]-d[r*W4])+Math.abs(d[i+1]-d[r*W4+1])>24){same=false;break}}if(same){cut=from+r+1;break}}}
  const part=canvas(src.width,cut-y);white(part).drawImage(src,0,y,src.width,cut-y,0,0,src.width,cut-y);
  pdf.add(part,w,h,margin,margin,iw,(cut-y)/k);y=cut}}
/* khung cách ly, không cho chạy script hay tải tài nguyên ngoài */
function frame(html,width){return new Promise(ok=>{const f=document.createElement('iframe');f.sandbox='allow-same-origin';f.setAttribute('aria-hidden','true');f.style.cssText=`position:fixed;left:-20000px;top:0;width:${width}px;height:1100px;border:0`;
 f.onload=()=>ok(f);f.srcdoc=`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data: blob:">${html}`;document.body.append(f)})}
async function shoot(el){
 await need('h2c');const w=Math.max(el.scrollWidth,el.offsetWidth),h=Math.max(el.scrollHeight,el.offsetHeight),k=Math.min(2,Math.sqrt(15e6/(w*h)),30000/h);
 return html2canvas(el,{scale:k,backgroundColor:'#ffffff',width:w,height:h,windowWidth:w,windowHeight:h,logging:false})}
const A4=[595.28,841.89];
const pageSize=o=>o.orient==='l'?[A4[1],A4[0]]:A4;
async function htmlPdf(files,o,progress){
 const out=[],jobs=[...files.map(f=>({name:base(f),get:async()=>decodeText(await f.arrayBuffer())}))];
 if(o.code?.trim())jobs.push({name:'trang-html',get:async()=>o.code});
 for(const j of jobs){progress('Đang dựng trang '+j.name);const pdf=await pdfMaker(),[w,h]=pageSize(o),width=o.orient==='l'?1123:794;
  const src=new DOMParser().parseFromString(await j.get(),'text/html');src.querySelectorAll('script,meta[http-equiv],iframe,object,embed,base').forEach(e=>e.remove());
  const fr=await frame(`<style>body{font:14px/1.5 Arial,sans-serif;margin:0;padding:32px;color:#000;background:#fff}img,table{max-width:100%}</style>${src.head.innerHTML}</head><body>${src.body.innerHTML}</body></html>`,width);
  try{slice(pdf,await shoot(fr.contentDocument.body),w,h)}finally{fr.remove()}
  out.push({name:j.name+'.pdf',blob:pdf.blob()})}
 return{out,notes:['Trang PDF là hình chụp bố cục (không bôi đen được chữ). Ảnh, CSS tải từ địa chỉ ngoài và mã JavaScript bị bỏ qua.']}}
function decodeText(buf){const b=new Uint8Array(buf);if(b[0]===255&&b[1]===254)return new TextDecoder('utf-16le').decode(buf);try{return new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{return new TextDecoder('windows-1258').decode(buf)}}
async function wordPdf(files,o,progress){
 await need('jszip','docx');const out=[];
 for(const f of files){if(!/\.docx$/i.test(f.name))throw new UserError('Chỉ nhận tệp .docx. Với .doc đời cũ, hãy mở bằng Word rồi lưu lại thành .docx.');
  progress('Đang dựng '+f.name);const fr=await frame('<style>body{margin:0;background:#fff}</style></head><body></body></html>',1400),d=fr.contentDocument;
  try{const holder=d.createElement('div');d.body.append(holder);
   try{await docx.renderAsync(await f.arrayBuffer(),holder,d.head,{inWrapper:false,useBase64URL:true,breakPages:true,ignoreLastRenderedPageBreak:false,experimental:true})}catch(e){console.error(e);throw new UserError('Không đọc được tệp Word. Tệp có thể bị hỏng hoặc có mật khẩu.')}
   for(let i=0;i<100&&[...d.images].some(x=>!x.getAttribute('src'));i++)await new Promise(r=>setTimeout(r,50));
   /* html2canvas chỉ nhận data:image/…, docx-preview trả về octet-stream */
   for(const im of d.images){const m=(im.getAttribute('src')||'').match(/^data:application\/octet-stream;base64,(.{0,8})/);if(m){const t=m[1].startsWith('iVBOR')?'png':m[1].startsWith('/9j/')?'jpeg':m[1].startsWith('R0lGOD')?'gif':m[1].startsWith('Qk')?'bmp':'svg+xml';im.src=im.src.replace('application/octet-stream','image/'+t)}}
   await Promise.all([...d.images].map(i=>i.decode().catch(()=>{})));
   const secs=[...holder.querySelectorAll('section')],pdf=await pdfMaker();
   for(const[i,s]of secs.entries()){progress(`${f.name}: phần ${i+1}/${secs.length}`);s.style.margin='0';s.style.boxShadow='none';
    const w=s.offsetWidth*.75,h=(parseFloat(s.style.minHeight)*(s.style.minHeight.endsWith('pt')?1:.75))||w*1.414;
    if(!s.textContent.trim()&&!s.querySelector('img,svg,table')&&secs.length>1)continue;
    const c=await shoot(s);if(s.offsetHeight*.75<=h*1.03)pdf.add(c,w,Math.max(h,s.offsetHeight*.75),0,0,w,s.offsetHeight*.75);else slice(pdf,c,w,h)}
   if(!pdf.pages)throw new UserError('Tệp Word không có nội dung.');
   out.push({name:base(f)+'.pdf',blob:pdf.blob()})}finally{fr.remove()}}
 return{out,notes:['Trang PDF là hình ảnh của tài liệu. Phông chữ và cách ngắt trang có thể khác Word một chút.']}}
async function excelPdf(files,o,progress){
 await need('xlsx');const out=[];
 for(const f of files){progress('Đang đọc '+f.name);let wb;
  try{const data=await f.arrayBuffer();wb=/\.csv$/i.test(f.name)?XLSX.read(decodeText(data),{type:'string',raw:true}):XLSX.read(data,{type:'array'})}catch{throw new UserError('Không đọc được bảng tính. Tệp có thể bị hỏng hoặc có mật khẩu.')}
  const pdf=await pdfMaker(),[w,h]=pageSize(o);
  for(const[i,name]of wb.SheetNames.entries()){if(wb.Workbook?.Sheets?.[i]?.Hidden)continue;const ws=wb.Sheets[name];if(!ws['!ref'])continue;progress(`${f.name}: ${name}`);
   const r=XLSX.utils.decode_range(ws['!ref']);if((r.e.r-r.s.r+1)*(r.e.c-r.s.c+1)>60000)throw new UserError(`Trang tính "${name}" quá lớn (hơn 60.000 ô). Hãy chia nhỏ tệp.`);
   const table=XLSX.utils.sheet_to_html(ws,{header:'',footer:''});
   const fr=await frame(`<style>body{margin:0;background:#fff;font:13px Arial,sans-serif;color:#000}div{display:inline-block;padding:4px;min-width:${o.orient==='l'?1000:700}px}h3{margin:0 0 8px}table{border-collapse:collapse}td{border:1px solid #aaa;padding:3px 8px;white-space:nowrap}td[data-t=n]{text-align:right}</style></head><body><div><h3>${xml(name)}</h3>${table}</div></body></html>`,1200);
   try{slice(pdf,await shoot(fr.contentDocument.querySelector('div')),w,h,24)}finally{fr.remove()}}
  if(!pdf.pages)throw new UserError('Bảng tính không có dữ liệu.');
  out.push({name:base(f)+'.pdf',blob:pdf.blob()})}
 return{out,notes:['Bảng được co vừa chiều ngang trang. Biểu đồ, ảnh và màu ô không được giữ.']}}

/* ---------- PPTX → PDF ---------- */
async function pptxPdf(files,o,progress){
 await need('jszip');const out=[];
 const kids=(e,n)=>e?[...e.children].filter(c=>c.localName===n):[],kid=(e,...p)=>p.reduce((x,n)=>kids(x,n)[0],e),all=(e,n)=>e?[...e.getElementsByTagName('*')].filter(c=>c.localName===n):[];
 for(const f of files){if(!/\.pptx$/i.test(f.name))throw new UserError('Chỉ nhận tệp .pptx. Với .ppt đời cũ, hãy lưu lại thành .pptx.');
  let z;try{z=await JSZip.loadAsync(await f.arrayBuffer())}catch{throw new UserError('Không đọc được tệp. Tệp có thể bị hỏng hoặc có mật khẩu.')}
  const cache={},doc=async p=>p&&z.file(p)?cache[p]||(cache[p]=new DOMParser().parseFromString(await z.file(p).async('string'),'application/xml')):null;
  const rels=async p=>{const i=p.lastIndexOf('/'),d=await doc(p.slice(0,i)+'/_rels'+p.slice(i)+'.rels'),m={};for(const r of all(d,'Relationship')){const t=r.getAttribute('Target');
    m[r.getAttribute('Id')]={type:r.getAttribute('Type').split('/').pop(),path:t[0]==='/'?t.slice(1):new URL(t,'http://x/'+p).pathname.slice(1)}}return m};
  const pres=await doc('ppt/presentation.xml');if(!pres)throw new UserError('Đây không phải tệp PowerPoint hợp lệ.');
  const prels=await rels('ppt/presentation.xml'),sz=all(pres,'sldSz')[0],EMU=12700,W=+sz.getAttribute('cx')/EMU,H=+sz.getAttribute('cy')/EMU,K=Math.min(2,1920/W);
  const paths=all(pres,'sldId').map(s=>prels[s.getAttribute('r:id')]?.path).filter(Boolean),pdf=await pdfMaker(),imgs={};
  for(const[si,path]of paths.entries()){progress(`${f.name}: slide ${si+1}/${paths.length}`);
   const sr=await rels(path),lp=Object.values(sr).find(r=>r.type==='slideLayout')?.path,lr=lp?await rels(lp):{},mp=Object.values(lr).find(r=>r.type==='slideMaster')?.path,mr=mp?await rels(mp):{};
   const layers=[{path:mp,d:await doc(mp),r:mr},{path:lp,d:await doc(lp),r:lr},{path,d:await doc(path),r:sr}];
   const theme=await doc(Object.values(mr).find(r=>r.type==='theme')?.path),scheme={};for(const e of all(theme,'clrScheme')[0]?.children||[]){const v=e.firstElementChild;scheme[e.localName]=v?.getAttribute('lastClr')||v?.getAttribute('val')}
   const alias={tx1:'dk1',bg1:'lt1',tx2:'dk2',bg2:'lt2'};
   const color=e=>{if(!e)return null;const c=[...e.children].find(x=>/Clr$/.test(x.localName));if(!c)return null;let v=c.localName==='srgbClr'?c.getAttribute('val'):c.localName==='schemeClr'?scheme[alias[c.getAttribute('val')]||c.getAttribute('val')]:c.getAttribute('lastClr')||({white:'FFFFFF',black:'000000'})[c.getAttribute('val')];
     if(!v)return null;const mod=+(kid(c,'lumMod')?.getAttribute('val')??1e5)/1e5,off=+(kid(c,'lumOff')?.getAttribute('val')??0)/1e5;
     return'rgb('+[0,2,4].map(i=>Math.min(255,Math.round(parseInt(v.slice(i,i+2),16)*mod+255*off))).join()+')'};
   const c=canvas(W*K,H*K),g=white(c);g.scale(K,K);
   const image=async p=>{if(!(p in imgs)){const file=z.file(p);imgs[p]=null;if(file)try{const ext=p.split('.').pop().toLowerCase(),blob=new Blob([await file.async('uint8array')],{type:ext==='svg'?'image/svg+xml':'image/'+ext});const im=new Image();im.src=URL.createObjectURL(blob);await im.decode();imgs[p]=im}catch{}}return imgs[p]};
   for(const l of [...layers].reverse()){const bg=kid(l.d?.documentElement,'cSld','bg');if(!bg)continue;const pr=kid(bg,'bgPr'),col=color(kid(pr,'solidFill')||kid(pr,'gradFill','gsLst','gs')||kid(bg,'bgRef'));
     const rid=kid(pr,'blipFill','blip')?.getAttribute('r:embed');if(rid){const im=await image(l.r[rid]?.path);if(im)g.drawImage(im,0,0,W,H)}else if(col){g.fillStyle=col;g.fillRect(0,0,W,H)}break}
   const ph=e=>{const p=all(e,'ph')[0];return p?{type:p.getAttribute('type')||'body',idx:p.getAttribute('idx')}:null};
   const inherit=(p,l)=>all(l.d,'sp').find(s=>{const q=ph(s);return q&&(p.idx!=null&&q.idx===p.idx||p.idx==null&&q.type.replace('ctrTitle','title')===p.type.replace('ctrTitle','title'))});
   const xf=e=>{const x=kid(e,'spPr','xfrm')||kid(e,'xfrm')||kid(e,'grpSpPr','xfrm');if(!x)return null;const n=(t,a)=>+(kid(x,t)?.getAttribute(a)||0)/EMU;
     return{x:n('off','x'),y:n('off','y'),w:n('ext','cx'),h:n('ext','cy'),cx:n('chOff','x'),cy:n('chOff','y'),cw:n('chExt','cx'),ch:n('chExt','cy'),rot:+(x.getAttribute('rot')||0)/60000,fh:x.getAttribute('flipH')==='1',fv:x.getAttribute('flipV')==='1'}};
   const text=(body,box,def)=>{if(!body)return;const bp=kid(body,'bodyPr'),ins=(a,d)=>+(bp?.getAttribute(a)??d)/EMU,L=ins('lIns',91440),T=ins('tIns',45720),R=ins('rIns',91440),B=ins('bIns',45720),width=Math.max(5,box.w-L-R);
     const fs=+(kid(bp,'normAutofit')?.getAttribute('fontScale')||1e5)/1e5,lines=[];let auto=0;
     for(const p of kids(body,'p')){const pp=kid(p,'pPr'),algn=pp?.getAttribute('algn')||def.algn,lvl=+(pp?.getAttribute('lvl')||0),indent=lvl*24;
       const bullet=kid(pp,'buNone')?'':kid(pp,'buAutoNum')?(++auto)+'. ':kid(pp,'buChar')?kid(pp,'buChar').getAttribute('char')+' ':def.bullet?'• ':'';
       const words=[];let size=def.size-lvl*2;
       for(const r of p.children){if(r.localName==='br'){words.push({br:1});continue}if(r.localName!=='r'&&r.localName!=='fld')continue;const rp=kid(r,'rPr'),s=(+(rp?.getAttribute('sz')||0)/100||def.size-lvl*2)*fs;size=s;
         const font=`${rp?.getAttribute('i')==='1'?'italic ':''}${(rp?.getAttribute('b')??(def.bold?'1':'0'))==='1'?'bold ':''}${s}px Arial`,col=color(kid(rp,'solidFill'))||def.color;
         for(const w of(kid(r,'t')?.textContent||'').split(/(\s+)/))if(w)words.push({w,font,col,s})}
       if(bullet&&words.length)words.unshift({w:bullet,font:`${size}px Arial`,col:words[0].col||def.color,s:size});
       let cur=[],cw=0,max=0;const push=()=>{lines.push({cur,cw,h:(max||size)*1.2,algn,indent});cur=[];cw=0;max=0};
       for(const t of words){if(t.br){push();continue}g.font=t.font;t.len=g.measureText(t.w).width;if(cw+t.len>width-indent&&cur.length&&t.w.trim())push();if(!cur.length&&!t.w.trim())continue;cur.push(t);cw+=t.len;max=Math.max(max,t.s)}push()}
     const total=lines.reduce((a,l)=>a+l.h,0),anchor=bp?.getAttribute('anchor')||def.anchor;let y=box.y+T+(anchor==='ctr'?(box.h-T-B-total)/2:anchor==='b'?box.h-T-B-total:0);
     g.textBaseline='alphabetic';for(const l of lines){let x=box.x+L+l.indent+(l.algn==='ctr'?(width-l.indent-l.cw)/2:l.algn==='r'?width-l.indent-l.cw:0);for(const t of l.cur){g.font=t.font;g.fillStyle=t.col;g.fillText(t.w,x,y+l.h*.82);x+=t.len}y+=l.h}};
   const draw=async(e,layer,map)=>{const tag=e.localName;if(tag==='AlternateContent'){const x=kid(e,'Fallback')||kid(e,'Choice');for(const k of x?.children||[])await draw(k,layer,map);return}
     if(!['sp','pic','grpSp','graphicFrame','cxnSp'].includes(tag))return;const p=ph(e);if(p&&layer.path!==path)return;
     let box=xf(e);const inh=p?[inherit(p,layers[1]),inherit(p,layers[0])].filter(Boolean):[];if(!box)for(const s of inh){box=xf(s);if(box)break}
     if(tag==='grpSp'){const b=box,sx=b&&b.cw?b.w/b.cw:1,sy=b&&b.ch?b.h/b.ch:1,child=b?q=>map({...q,x:b.x+(q.x-b.cx)*sx,y:b.y+(q.y-b.cy)*sy,w:q.w*sx,h:q.h*sy}):map;for(const k of e.children)await draw(k,layer,child);return}
     if(!box)return;box=map(box);g.save();g.translate(box.x+box.w/2,box.y+box.h/2);g.rotate(box.rot*Math.PI/180);g.translate(-box.x-box.w/2,-box.y-box.h/2);
     if(tag==='pic'){const b=kid(e,'blipFill','blip'),im=await image(layer.r[b?.getAttribute('r:embed')]?.path);if(im){const s=kid(e,'blipFill','srcRect'),cr=a=>+(s?.getAttribute(a)||0)/1e5,sx=im.width*cr('l'),sy=im.height*cr('t');g.drawImage(im,sx,sy,im.width*(1-cr('l')-cr('r')),im.height*(1-cr('t')-cr('b')),box.x,box.y,box.w,box.h)}}
     else if(tag==='graphicFrame'){const tbl=all(e,'tbl')[0];if(tbl){const cols=all(tbl,'gridCol').map(x=>+x.getAttribute('w')/EMU);let y=box.y;for(const tr of kids(tbl,'tr')){const h=+tr.getAttribute('h')/EMU;let x=box.x,i=0;
           for(const tc of kids(tr,'tc')){const span=+(tc.getAttribute('gridSpan')||1),w=cols.slice(i,i+span).reduce((a,b)=>a+b,0);if(tc.getAttribute('hMerge')!=='1'){const fill=color(kid(tc,'tcPr','solidFill'));if(fill){g.fillStyle=fill;g.fillRect(x,y,w,h)}g.strokeStyle='#999';g.lineWidth=.7;g.strokeRect(x,y,w,h);text(kid(tc,'txBody'),{x,y,w,h},{size:14,color:'#000',anchor:'t'});x+=w}i++}y+=h}}
       else{g.strokeStyle='#999';g.strokeRect(box.x,box.y,box.w,box.h);g.fillStyle='#666';g.font='12px Arial';g.fillText('(Biểu đồ / đối tượng không hỗ trợ)',box.x+6,box.y+18)}}
     else{const sp=kid(e,'spPr'),style=kid(e,'style'),fill=kid(sp,'noFill')?null:color(kid(sp,'solidFill')||kid(sp,'gradFill','gsLst','gs'))||(!p&&!kid(sp,'blipFill')?color(kid(style,'fillRef')):null);
       const ln=kid(sp,'ln'),stroke=kid(ln,'noFill')?null:color(kid(ln,'solidFill'))||(!p?color(kid(style,'lnRef')):null),geom=kid(sp,'prstGeom')?.getAttribute('prst');
       g.beginPath();if(tag==='cxnSp'){g.moveTo(box.fh?box.x+box.w:box.x,box.fv?box.y+box.h:box.y);g.lineTo(box.fh?box.x:box.x+box.w,box.fv?box.y:box.y+box.h)}
       else if(geom==='ellipse')g.ellipse(box.x+box.w/2,box.y+box.h/2,box.w/2,box.h/2,0,0,7);else if(geom==='roundRect'&&g.roundRect)g.roundRect(box.x,box.y,box.w,box.h,Math.min(box.w,box.h)*.16);else g.rect(box.x,box.y,box.w,box.h);
       if(fill&&tag!=='cxnSp'){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=+(ln?.getAttribute('w')||9525)/EMU;g.stroke()}
       const title=p&&/title/i.test(p.type),sub=p?.type==='subTitle';let size=title?40:sub?24:p?.type==='body'?24:18;
       for(const s of inh){const sz=all(kid(s,'txBody'),'defRPr')[0]?.getAttribute('sz');if(sz){size=sz/100;break}}
       const m=layers[0].d,st=p&&all(m,title?'titleStyle':'bodyStyle')[0],mc=color(kid(st,'lvl1pPr','defRPr','solidFill'));
       const algn=inh.map(s=>all(kid(s,'txBody'),'lvl1pPr')[0]?.getAttribute('algn')).find(Boolean)||kid(st,'lvl1pPr')?.getAttribute('algn')||'l',anchor=inh.map(s=>kid(s,'txBody','bodyPr')?.getAttribute('anchor')).find(Boolean)||(geom&&!p&&fill?'ctr':'t');
       text(kid(e,'txBody'),box,{size,bold:false,algn,anchor,bullet:p?.type==='body'&&!!kid(st,'lvl1pPr','buChar'),color:color(kid(style,'fontRef'))||mc||(scheme.dk1?'#'+scheme.dk1:'#000')})}
     g.restore()};
   for(const l of layers){if(!l.d)continue;if(l.path!==path&&layers[2].d.documentElement.getAttribute('showMasterSp')==='0')continue;for(const e of kid(l.d.documentElement,'cSld','spTree')?.children||[])await draw(e,l,q=>q)}
   pdf.add(c,W,H);await tick()}
  if(!pdf.pages)throw new UserError('Bản trình chiếu không có slide nào.');
  out.push({name:base(f)+'.pdf',blob:pdf.blob()})}
 return{out,notes:['Giữ chữ, ảnh, khối màu và bảng cơ bản. Biểu đồ, SmartArt, hiệu ứng và phông riêng không được giữ; hãy xem lại PDF trước khi gửi.']}}

/* ---------- ảnh ---------- */
const isHeic=f=>/\.(heic|heif)$/i.test(f.name)||/hei[cf]/.test(f.type);
async function loadImage(file){
 let blob=file;if(isHeic(file)){await need('heic');try{blob=await heic2any({blob:file,toType:'image/png'})}catch(e){console.error(e);throw new UserError(`Không đọc được ${file.name} (HEIC).`)}if(Array.isArray(blob))blob=blob[0]}
 else if(/\.svg$/i.test(file.name))blob=new Blob([file],{type:'image/svg+xml'});
 const url=URL.createObjectURL(blob),im=new Image();im.src=url;
 try{await im.decode()}catch{throw new UserError(`Không đọc được ảnh ${file.name}.`)}finally{setTimeout(()=>URL.revokeObjectURL(url),30000)}
 const w=im.naturalWidth||1200,h=im.naturalHeight||1200,k=fit(w,h),c=canvas(w*k,h*k);white(c).drawImage(im,0,0,c.width,c.height);return c}
async function imgPdf(files,o,progress){
 const pdf=await pdfMaker(),m=+o.margin||0;
 for(const[i,f]of files.entries()){progress(`Ảnh ${i+1}/${files.length}`);const c=await loadImage(f);
  if(o.size==='fit'){const w=c.width*.75,h=c.height*.75;pdf.add(c,w+m*2,h+m*2,m,m,w,h)}
  else{const[w,h]=c.width>c.height?[A4[1],A4[0]]:A4,k=Math.min((w-m*2)/c.width,(h-m*2)/c.height);pdf.add(c,w,h,(w-c.width*k)/2,(h-c.height*k)/2,c.width*k,c.height*k)}}
 return{out:[{name:(files.length>1?'anh-gop':base(files[0]))+'.pdf',blob:pdf.blob()}]}}
async function imgJpg(files,o,progress){
 const out=[];for(const[i,f]of files.entries()){progress(`Ảnh ${i+1}/${files.length}`);const c=await loadImage(f);out.push({name:base(f)+'.jpg',blob:await toBlob(c,'image/jpeg',(+o.quality||90)/100)})}
 return{out}}
async function imgWord(files,o,progress){
 const pages=[];let worker,found=false;
 try{for(const[i,f]of files.entries()){progress(`Ảnh ${i+1}/${files.length}`);const c=await loadImage(f);
  if(o.mode==='image'){const[w,h]=c.width>c.height?[A4[1],A4[0]]:A4,k=Math.min(w/c.width,h/c.height);pages.push({w:c.width*k,h:c.height*k,image:await toBlob(c,'image/jpeg')});found=true;continue}
  worker=worker||await ocrWorker(o.lang||'vie+eng',progress);const{data}=await worker.recognize(c),text=data.text.trim().normalize('NFC');if(text)found=true;
  pages.push({w:A4[0],h:A4[1],body:text.split(/\n{2,}/).map(s=>wPara(s.replace(/\n/g,' '))).join('')})}}
 finally{await worker?.terminate()}
 if(!found)throw new UserError('Không nhận ra chữ nào. Hãy dùng ảnh rõ nét, chụp thẳng.');
 return{out:[{name:(files.length>1?'anh-gop':base(files[0]))+'.docx',blob:await makeDocx(pages)}],notes:o.mode==='image'?[]:['Chữ được nhận dạng tự động, hãy soát lại. Chữ viết tay thường đọc sai.']}}

/* ---------- DXF → PDF ---------- */
async function dxfPdf(files,o,progress){
 const out=[];
 for(const f of files){progress('Đang đọc '+f.name);const buf=await f.arrayBuffer(),head=new TextDecoder('latin1').decode(buf.slice(0,22));
  if(/^AC10\d\d/.test(head)||/\.dwg$/i.test(f.name))throw new UserError('Đây là tệp DWG (định dạng riêng của AutoCAD), trang chưa đọc được. Trong AutoCAD chọn Save As → DXF, rồi tải tệp .dxf lên đây.');
  if(head.startsWith('AutoCAD Binary DXF'))throw new UserError('DXF dạng nhị phân chưa hỗ trợ. Hãy lưu dạng ASCII DXF.');
  const raw=decodeText(buf).split(/\r\n|\r|\n/),pairs=[];for(let i=0;i+1<raw.length;i+=2)pairs.push([+raw[i].trim(),raw[i+1].trim()]);
  const blocks={},ents=[];let section='',block=null,cur=null;
  for(const[code,v]of pairs){
   if(code===0){cur=null;if(v==='SECTION'){section='?';continue}if(v==='ENDSEC'){section='';continue}
    if(v==='BLOCK'){block={ents:[],bx:0,by:0,head:true};continue}if(v==='ENDBLK'){if(block)blocks[block.name]=block;block=null;continue}
    if(section==='ENTITIES'||block){cur={type:v,c:{},pts:[]};(block?block.ents:ents).push(cur);if(block)block.head=false}continue}
   if(section==='?'&&code===2){section=v;continue}
   if(block&&block.head){if(code===2)block.name=v;if(code===10)block.bx=+v;if(code===20)block.by=+v;continue}
   if(!cur)continue;if(code===10&&cur.type==='LWPOLYLINE')cur.pts.push({x:+v,y:0});else if(code===20&&cur.type==='LWPOLYLINE')cur.pts[cur.pts.length-1].y=+v;else if(code===42&&cur.type==='LWPOLYLINE'&&cur.pts.length)cur.pts[cur.pts.length-1].b=+v;
   else if((code===1||code===3)&&/TEXT/.test(cur.type))cur.text=(cur.text||'')+v;else cur.c[code]=v}
  const shapes=[],texts=[],skipped=new Set();let poly=null;
  const arcPts=(cx,cy,r,a,b,rx=1,ry=1)=>{if(b<=a)b+=Math.PI*2;const n=Math.max(8,Math.ceil((b-a)*24));return Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n;return[cx+r*rx*Math.cos(t),cy+r*ry*Math.sin(t)]})};
  const bulged=(pts,closed)=>{const res=[];const n=pts.length;for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n];res.push([p.x,p.y]);if(p.b&&(closed||i<n-1)){const th=4*Math.atan(p.b),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),r=d/(2*Math.sin(th/2)),a=Math.atan2(dy,dx)+Math.PI/2-th/2,cx=p.x+r*Math.cos(a),cy=p.y+r*Math.sin(a),s=Math.atan2(p.y-cy,p.x-cx);for(let k=1;k<16;k++){const t=s+th*k/16;res.push([cx+Math.abs(r)*Math.cos(t),cy+Math.abs(r)*Math.sin(t)])}}}if(closed&&n)res.push([pts[0].x,pts[0].y]);return res};
  const walk=(list,tf,depth)=>{for(const e of list){const c=e.c,n=k=>+(c[k]||0),add=p=>shapes.push(p.map(tf));
    if(e.type==='LINE')add([[n(10),n(20)],[n(11),n(21)]]);
    else if(e.type==='CIRCLE')add(arcPts(n(10),n(20),n(40),0,Math.PI*2));
    else if(e.type==='ARC')add(arcPts(n(10),n(20),n(40),n(50)*Math.PI/180,n(51)*Math.PI/180));
    else if(e.type==='ELLIPSE'){const mx=n(11),my=n(21),a=Math.hypot(mx,my),rot=Math.atan2(my,mx),k=n(40);let s=n(41),t=c[42]===undefined?Math.PI*2:n(42);if(t<=s)t+=Math.PI*2;add(Array.from({length:65},(_,i)=>{const u=s+(t-s)*i/64,x=a*Math.cos(u),y=a*k*Math.sin(u);return[n(10)+x*Math.cos(rot)-y*Math.sin(rot),n(20)+x*Math.sin(rot)+y*Math.cos(rot)]}))}
    else if(e.type==='LWPOLYLINE')add(bulged(e.pts,n(70)&1));
    else if(e.type==='POLYLINE')poly={pts:[],closed:n(70)&1,tf};
    else if(e.type==='VERTEX'){poly?.pts.push({x:n(10),y:n(20),b:n(42)})}
    else if(e.type==='SEQEND'){if(poly?.pts.length)shapes.push(bulged(poly.pts,poly.closed).map(poly.tf));poly=null}
    else if(e.type==='SPLINE'){skipped.add('SPLINE (vẽ gần đúng)');}
    else if(e.type==='TEXT'||e.type==='MTEXT'){const s=(e.text||'').replace(/\\P/g,' ').replace(/\\U\+([0-9A-F]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/\\[A-OQ-Za-z][^;\\]*;|[{}]|\\[LlOoKk]/g,'').replace(/%%d/gi,'°').replace(/%%c/gi,'Ø').replace(/%%p/gi,'±');
      const p=tf([n(10),n(20)]),q=tf([n(10),n(20)+n(40)]),r=c[11]!==undefined&&e.type==='MTEXT'?Math.atan2(n(21),n(11)):n(50)*Math.PI/180;texts.push({p,h:Math.hypot(q[0]-p[0],q[1]-p[1]),s,r,top:e.type==='MTEXT'})}
    else if(e.type==='INSERT'){const b=blocks[c[2]];if(b&&depth<8){const sx=c[41]===undefined?1:n(41),sy=c[42]===undefined?1:n(42),a=n(50)*Math.PI/180;walk(b.ents,([x,y])=>{const u=(x-b.bx)*sx,v=(y-b.by)*sy;return tf([n(10)+u*Math.cos(a)-v*Math.sin(a),n(20)+u*Math.sin(a)+v*Math.cos(a)])},depth+1)}}
    else if(e.type!=='ATTDEF'&&e.type!=='VIEWPORT')skipped.add(e.type)}};
  walk(ents,p=>p,0);
  const pts=[...shapes.flat(),...texts.flatMap(t=>[t.p,[t.p[0]+t.h*.6*t.s.length,t.p[1]+t.h]])].filter(p=>p.every(Number.isFinite));
  if(!pts.length)throw new UserError('Không tìm thấy nét vẽ nào trong DXF.');
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const[x,y]of pts){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
  const big=o.paper==='a3'?[1190.55,841.89]:[A4[1],A4[0]],[W,H]=(x1-x0)>=(y1-y0)?big:[big[1],big[0]],m=28,k=Math.min((W-2*m)/((x1-x0)||1),(H-2*m)/((y1-y0)||1)),S=Math.sqrt(15e6/(W*H)),c=canvas(W*S,H*S),g=white(c);g.scale(S,S);
  const X=x=>m+(x-x0)*k+(W-2*m-(x1-x0)*k)/2,Y=y=>H-m-(y-y0)*k-(H-2*m-(y1-y0)*k)/2;
  g.strokeStyle=g.fillStyle='#000';g.lineWidth=.5;g.lineJoin='round';
  for(const s of shapes){g.beginPath();s.forEach(([x,y],i)=>i?g.lineTo(X(x),Y(y)):g.moveTo(X(x),Y(y)));g.stroke()}
  for(const t of texts){g.save();g.translate(X(t.p[0]),Y(t.p[1]));g.rotate(-t.r);g.font=`${Math.max(1,t.h*k*1.35)}px Arial`;g.textBaseline=t.top?'top':'alphabetic';g.fillText(t.s,0,0);g.restore()}
  const pdf=await pdfMaker();pdf.add(c,W,H);out.push({name:base(f)+'.pdf',blob:pdf.blob(),skipped:[...skipped]})}
 const sk=[...new Set(out.flatMap(x=>x.skipped||[]))];
 return{out,notes:['Bản vẽ được co vừa trang (không theo tỉ lệ in), nét đen.',...(sk.length?['Đối tượng chưa hỗ trợ: '+sk.join(', ')]:[])]}}

/* ---------- danh mục công cụ ---------- */
const PAGES={k:'pages',t:'Trang cần chuyển (bỏ trống = tất cả)',ph:'Ví dụ: 1-3, 5'};
const DPI={k:'dpi',t:'Độ nét',s:[['150','Vừa (150 dpi)'],['96','Nhẹ (96 dpi)'],['220','Cao (220 dpi)'],['300','Rất cao (300 dpi)']]};
const QUAL={k:'quality',t:'Chất lượng',s:[['90','Cao'],['75','Vừa'],['100','Tối đa']]};
const ORIENT={k:'orient',t:'Khổ giấy',s:[['p','A4 dọc'],['l','A4 ngang']]};
const OCR={k:'ocr',t:'Nhận dạng chữ (OCR) cho trang scan',c:true};
const IMG='image/*,.heic,.heif';
const T=(id,n,d,group,color,letter,accept,run,opts=[],pop=false,file=id+'.html')=>({id,n,d,group,color,letter,accept,run,opts,pop,file});
const TOOLS=[
 T('pdf-word','PDF sang Word','Ra tệp .docx sửa được, có OCR cho bản scan','from','#2b73d9','W','.pdf',pdfWord,[{k:'mode',t:'Kiểu chuyển',s:[['text','Sửa được chữ'],['image','Giữ nguyên hình dạng (không sửa chữ)']]},OCR,PAGES],true,'pdf-sang-word.html'),
 T('img-pdf','Ảnh sang PDF','Gộp nhiều ảnh thành một PDF','to','#c530a8','▣',IMG,imgPdf,[{k:'size',t:'Khổ trang',s:[['a4','A4'],['fit','Vừa khít ảnh']]},{k:'margin',t:'Lề',s:[['0','Không lề'],['18','Lề nhỏ'],['40','Lề rộng']]}],true,'anh-sang-pdf.html'),
 T('word-pdf','Word sang PDF','Chuyển .docx thành PDF','to','#2b73d9','W','.docx',wordPdf,[],true,'word-sang-pdf.html'),
 T('pdf-excel','PDF sang Excel','Lấy bảng và chữ ra .xlsx','from','#0a9e47','X','.pdf',pdfExcel,[{k:'numbers',t:'Tự đổi chữ số thành số',c:true},{k:'one',t:'Gộp mọi trang vào một trang tính',c:false},PAGES],true,'pdf-sang-excel.html'),
 T('pdf-pptx','PDF sang PPTX','Mỗi trang PDF thành một slide','from','#e8620c','P','.pdf',pdfPptx,[{k:'mode',t:'Kiểu chuyển',s:[['image','Giữ nguyên hình dạng'],['text','Sửa được chữ (bỏ hình)']]},PAGES],true,'pdf-sang-pptx.html'),
 T('pdf-dxf','PDF sang DXF','Lấy nét vẽ và chữ cho phần mềm CAD','from','#444b55','⌗','.pdf',pdfDxf,[PAGES],true,'pdf-sang-dxf.html'),
 T('pdf-jpg','PDF sang JPG','Xuất từng trang thành ảnh JPG','from','#c530a8','▣','.pdf',(f,o,p)=>pdfImages(f,o,p,'jpg'),[DPI,QUAL,PAGES],true,'pdf-sang-jpg.html'),
 T('img-jpg','Hình ảnh sang JPG','PNG, WebP, GIF, BMP, SVG, HEIC ra JPG','img','#c530a8','▣',IMG+',.svg',imgJpg,[QUAL],true,'anh-sang-jpg.html'),
 T('img-word','Ảnh sang Word','Đọc chữ trong ảnh (tiếng Việt, Anh)','img','#c530a8','▣',IMG,imgWord,[{k:'mode',t:'Kiểu chuyển',s:[['text','Đọc chữ (OCR)'],['image','Chèn ảnh vào Word']]},{k:'lang',t:'Ngôn ngữ',s:[['vie+eng','Tiếng Việt + Anh'],['vie','Tiếng Việt'],['eng','Tiếng Anh']]}],true,'anh-sang-word.html'),
 T('dxf-pdf','DXF (CAD) sang PDF','In bản vẽ DXF; DWG cần lưu thành DXF trước','to','#444b55','⌗','.dxf,.dwg',dxfPdf,[{k:'paper',t:'Khổ giấy',s:[['a4','A4'],['a3','A3']]}],true,'dxf-sang-pdf.html'),
 T('pdf-epub','PDF sang EPUB','Đọc trên điện thoại, máy đọc sách','from','#444b55','E','.pdf',pdfEpub,[PAGES],true,'pdf-sang-epub.html'),
 T('excel-pdf','Excel sang PDF','Chuyển .xlsx, .xls, .csv thành PDF','to','#0a9e47','X','.xlsx,.xls,.xlsm,.csv,.ods',excelPdf,[ORIENT],true,'excel-sang-pdf.html'),
 T('pdf-svg','PDF sang SVG','Mỗi trang thành một ảnh vectơ','from','#444b55','S','.pdf',pdfSvg,[PAGES],true,'pdf-sang-svg.html'),
 T('html-pdf','HTML sang PDF','Tệp .html hoặc dán mã HTML','to','#444b55','H','.html,.htm,.txt',htmlPdf,[ORIENT,{k:'code',t:'Hoặc dán mã HTML vào đây',area:true}],true,'html-sang-pdf.html'),
 T('pdf-txt','PDF sang TXT','Lấy toàn bộ chữ','from','#444b55','T','.pdf',pdfTxt,[OCR,PAGES],true,'pdf-sang-txt.html'),
 T('heic-jpg','HEIC sang JPG','Đổi ảnh iPhone sang JPG','img','#c530a8','▣','.heic,.heif',imgJpg,[QUAL],true,'heic-sang-jpg.html'),
 T('pdf-png','PDF sang PNG','Xuất từng trang thành ảnh PNG','from','#c530a8','▣','.pdf',(f,o,p)=>pdfImages(f,o,p,'png'),[DPI,PAGES],false,'pdf-sang-png.html'),
 T('pptx-pdf','PPTX sang PDF','Chuyển bản trình chiếu thành PDF','to','#e8620c','P','.pptx',pptxPdf,[],false,'pptx-sang-pdf.html'),
 T('jpg-pdf','JPG sang PDF','Gộp ảnh JPG thành PDF','to','#c530a8','▣','.jpg,.jpeg',imgPdf,[{k:'size',t:'Khổ trang',s:[['a4','A4'],['fit','Vừa khít ảnh']]},{k:'margin',t:'Lề',s:[['0','Không lề'],['18','Lề nhỏ'],['40','Lề rộng']]}],false,'jpg-sang-pdf.html'),
 T('png-pdf','PNG sang PDF','Gộp ảnh PNG thành PDF','to','#c530a8','▣','.png',imgPdf,[{k:'size',t:'Khổ trang',s:[['a4','A4'],['fit','Vừa khít ảnh']]},{k:'margin',t:'Lề',s:[['0','Không lề'],['18','Lề nhỏ'],['40','Lề rộng']]}],false,'png-sang-pdf.html')];
const byId=id=>TOOLS.find(t=>t.id===id);

/* ---------- giao diện ---------- */
const CSS=`.cv-tabs{display:flex;gap:6px;overflow-x:auto;padding:4px 0 10px}.cv-tabs button{white-space:nowrap;font-size:14px;padding:9px 16px;font-weight:600}.cv-tabs button[aria-pressed=true]{background:#fde3e3;color:#a81414;border-color:#fde3e3}
.cv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:6px 0 20px}.cv-grid a{display:flex;flex-direction:column;gap:12px;padding:16px;background:var(--card);border:1px solid var(--line);border-radius:14px;text-decoration:none;color:inherit;font-weight:700;line-height:1.35}.cv-grid a:hover{border-color:var(--c)}
.cv-ic{width:34px;height:34px;border-radius:8px;background:var(--c);color:#fff;display:grid;place-items:center;font-weight:800;font-size:17px}
.cv .drop{--c:#c93a32;cursor:pointer}.cv-list{list-style:none;padding:0;margin:12px 0}.cv-list li{display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);text-align:left}.cv-list span{flex:1;min-width:0;overflow-wrap:anywhere}.cv-list small{color:var(--mut);white-space:nowrap}.cv-list button{padding:5px 11px;font-size:14px}
.cv label.chk{display:flex;gap:8px;align-items:center;min-width:100%}.cv label.chk input{width:auto}.cv textarea{min-height:120px;font:13px monospace}.cv .go:disabled{opacity:.55;cursor:default}.cv progress{width:100%;margin-top:10px}.cv-err{color:#d32f2f;font-weight:700}`;
function css(){if(!document.getElementById('cv-css')){const s=document.createElement('style');s.id='cv-css';s.textContent=CSS;document.head.append(s)}}
const size=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';
const save=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),15000)};
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
function accepts(t,f){return t.accept.split(',').some(a=>a==='image/*'?/^image\//.test(f.type)||/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name):f.name.toLowerCase().endsWith(a))}
function mount(host,id){
 css();const t=byId(id),multiple=true;let files=[],busy=false;
 const input=el('input',{type:'file',id:'file',accept:t.accept,multiple});input.hidden=true;
 const drop=el('div',{className:'drop',id:'drop',tabIndex:0},el('p',{textContent:'Kéo thả tệp vào đây, hoặc bấm để chọn (chọn được nhiều tệp)'}),el('button',{type:'button',textContent:'Chọn tệp'}),input);
 const list=el('ul',{className:'cv-list'}),row=el('div',{className:'row'}),go=el('button',{className:'go',type:'button',textContent:'Chuyển đổi',disabled:true}),status=el('div',{id:'cv-out'});status.setAttribute('aria-live','polite');
 const opts={};
 for(const o of t.opts){let c;if(o.c!==undefined){c=el('input',{type:'checkbox',checked:o.c});row.append(el('label',{className:'chk'},c,o.t))}
  else{if(o.s){c=el('select');o.s.forEach(([v,n])=>c.append(el('option',{value:v,textContent:n})))}else if(o.area){c=el('textarea',{placeholder:'<h1>Xin chào</h1>'});c.oninput=()=>go.disabled=busy||!(files.length||c.value.trim())}else c=el('input',{type:'text',placeholder:o.ph||''});
   const l=el('label',{},o.t,c);if(o.area)l.style.minWidth='100%';row.append(l)}opts[o.k]=c}
 const values=()=>Object.fromEntries(Object.entries(opts).map(([k,c])=>[k,c.type==='checkbox'?c.checked:c.value]));
 function draw(){list.replaceChildren(...files.map((f,i)=>{const up=el('button',{type:'button',textContent:'↑',title:'Đưa lên',disabled:!i||busy}),del=el('button',{type:'button',textContent:'✕',title:'Bỏ tệp',disabled:busy});
   up.onclick=()=>{[files[i-1],files[i]]=[files[i],files[i-1]];draw()};del.onclick=()=>{files.splice(i,1);draw()};return el('li',{},el('span',{textContent:f.name}),el('small',{textContent:size(f.size)}),...(files.length>1?[up]:[]),del)}));
  go.disabled=busy||!(files.length||opts.code?.value.trim())}
 function add(more){if(busy)return;const ok=[...more].filter(f=>accepts(t,f)),bad=more.length-ok.length;
  status.replaceChildren(...(bad?[el('p',{className:'cv-err',textContent:`Bỏ qua ${bad} tệp không đúng định dạng (${t.accept.replace('image/*','ảnh')}).`})]:[]));
  for(const f of ok)if(f.size>200*1048576)status.append(el('p',{className:'cv-err',textContent:f.name+' lớn hơn 200 MB, trình duyệt không xử lý nổi.'}));else files.push(f);draw()}
 input.onchange=e=>{add(e.target.files);if(e.target===input)input.value=''};
 drop.onclick=e=>{if(e.target!==input)input.click()};drop.onkeydown=e=>{if(e.key==='Enter'&&e.target===drop)input.click()};
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('on')};drop.ondragleave=()=>drop.classList.remove('on');drop.ondrop=e=>{e.preventDefault();e.stopPropagation();drop.classList.remove('on');add(e.dataTransfer.files)};
 go.onclick=async()=>{busy=true;draw();const msg=el('p',{textContent:'Đang chuẩn bị…'});status.replaceChildren(msg,el('progress'));
  try{const res=await t.run([...files],values(),m=>msg.textContent=m);
   const items=res.out.map(r=>{const b=el('button',{type:'button',textContent:'Tải về'});b.onclick=()=>save(r.blob,r.name);return el('li',{},el('span',{textContent:r.name}),el('small',{textContent:size(r.blob.size)}),b)});
   const box=[el('p',{},el('b',{textContent:'Xong. '+res.out.length+' tệp.'})),el('ul',{className:'cv-list'},...items)];
   if(res.out.length>1){const all=el('button',{type:'button',className:'go',textContent:'Tải tất cả (ZIP)'});all.onclick=async()=>{await need('jszip');const z=new JSZip(),used=new Set();res.out.forEach((r,i)=>{const n=used.has(r.name)?i+1+'-'+r.name:r.name;used.add(n);z.file(n,r.blob)});save(await zipBlob(z),t.id+'.zip')};box.push(all)}
   for(const n of res.notes||[])box.push(el('p',{},el('small',{textContent:n})));status.replaceChildren(...box)}
  catch(e){console.error(e);status.replaceChildren(el('p',{className:'cv-err',textContent:e instanceof UserError?e.message:'Không chuyển được tệp này. Hãy kiểm tra tệp và mạng rồi thử lại.'}))}
  finally{busy=false;draw()}};
 host.classList.add('cv');host.replaceChildren(drop,list,row,go,status)}
function grid(host){
 css();const tabs=[['pop','Định dạng phổ biến',t=>t.pop],['from','Từ PDF',t=>t.group==='from'],['to','Sang PDF',t=>t.group==='to'],['img','Chuyển đổi ảnh',t=>t.group==='img'||/^(img|jpg|png|heic)-|-(jpg|png)$/.test(t.id)],['all','Tất cả',()=>true]];
 const bar=el('div',{className:'cv-tabs'}),box=el('div',{className:'cv-grid'});
 const show=([id,,fn])=>{[...bar.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===id));box.replaceChildren(...TOOLS.filter(fn).map(t=>{const a=el('a',{href:t.file},el('span',{className:'cv-ic',textContent:t.letter}),t.n);a.style.setProperty('--c',t.color);return a}))};
 tabs.forEach(tab=>{const b=el('button',{type:'button',textContent:tab[1]});b.dataset.id=tab[0];b.onclick=()=>show(tab);bar.append(b)});
 host.replaceChildren(bar,box);show(tabs[0])}
window.CD={TOOLS,mount,grid};
})();
