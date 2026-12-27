/* Bản nâng cấp: nạp sau script chính */
// 1. Không sửa chữ khi đang gõ (hết nhảy con trỏ); chỉ thêm dấu chấm khi rời ô
fmt=()=>{};
const isMoney=e=>e.classList.contains('money')||e.id==='va';
addEventListener('focusout',e=>{const t=e.target;if(t.matches&&t.matches('input')&&isMoney(t)&&t.value){t.value=Math.round(money('#'+t.id)).toLocaleString('vi-VN')}});
addEventListener('input',e=>{const t=e.target;if(!(t.matches('input')&&isMoney(t)))return;let h=t.nextElementSibling;if(!h){h=document.createElement('small');t.after(h)}h.textContent='= '+vnd(money('#'+t.id))},true);
document.head.insertAdjacentHTML('beforeend','<style>#out{min-height:120px}td,th{padding:8px 4px}.tb{max-height:320px;overflow:auto}.tb td{text-align:right;font-size:13px}.acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0}</style>');
const toBlob=(c,t,q)=>new Promise(ok=>c.toBlob(ok,t,q)),kb=n=>(n/1024).toFixed(0)+' KB';
const box=(h,v)=>field(h,v),row=(...a)=>`<div class="row">${a.join('')}</div>`;
const table=a=>`<table>${a.map(x=>`<tr><td>${x[0]}<td>${x[1]}`).join('')}</table>`;
function zone(fn){const f=$('#file'),d=$('#drop');let files=[];const run=()=>files.length&&fn(files).catch(e=>{console.error(e);say('Không xử lý được tệp. Hãy kiểm tra định dạng, mạng rồi thử lại.')});
f.onchange=e=>{if(e.target.files.length){files=[...e.target.files];e.target.value='';run()}};
d.ondragover=e=>{e.preventDefault();d.classList.add('on')};d.ondrop=e=>{e.preventDefault();d.classList.remove('on');files=[...e.dataTransfer.files];run()};
$('#panel').onchange=e=>{if(e.target!==f)run()}}

// 2. Ảnh: nhiều tệp, dung lượng đích, xoay, lật, ZIP
Object.assign(tools[1],{d:'Nén hàng loạt, đổi định dạng, xoay, đổi cỡ',
h:row(box('Định dạng',sel('fmt',[['jpeg','JPG'],['webp','WebP'],['png','PNG']])),box('Chất lượng %',num('ql',75)),box('Dung lượng tối đa (KB, bỏ trống nếu không cần)',num('kbm','')),box('Rộng tối đa (px)',num('mw',1920)),box('Xoay',sel('rot',[[0,'Không'],[90,'90° phải'],[180,'180°'],[270,'90° trái']])),box('Lật ngang',sel('flip',[[0,'Không'],[1,'Có']])))+drop('image/*').replace('type="file"','type="file" multiple'),
init(){let run=0;zone(async files=>{const id=++run,done=[],rows=[],used=new Set();
for(const[i,f]of files.entries()){say(`Đang xử lý ${i+1}/${files.length}…`);
const im=await createImageBitmap(f),r=+$('#rot').value,type='image/'+$('#fmt').value,max=dec('#kbm')*1024;
let k=Math.min(1,(dec('#mw')||im.width)/(r%180?im.height:im.width)),b;
for(let n=0;n<8;n++){const w=Math.max(1,Math.round(im.width*k)),h=Math.max(1,Math.round(im.height*k)),c=document.createElement('canvas'),g=c.getContext('2d');
c.width=r%180?h:w;c.height=r%180?w:h;if(type==='image/jpeg'){g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)}
g.translate(c.width/2,c.height/2);g.rotate(r*Math.PI/180);if(+$('#flip').value)g.scale(-1,1);g.drawImage(im,-w/2,-h/2,w,h);
let q=Math.min(100,Math.max(1,dec('#ql')||75))/100;b=await toBlob(c,type,q);
while(max&&b.size>max&&q>.4&&type!=='image/png'){q-=.1;b=await toBlob(c,type,q)}
if(!max||b.size<=max)break;k*=.82}
if(id!==run)return;
let name=`${base(f)}-moi.${b.type.split('/')[1]}`;if(used.has(name))name=`${i+1}-${name}`;used.add(name);
done.push([name,b]);rows.push([name.replace(/</g,'&lt;'),`${kb(f.size)} → ${kb(b.size)}${max&&b.size>max?' (chưa đạt)':''}`])}
say(table(rows)+(done.length===1?`<img class="prev" alt="Kết quả" src="${URL.createObjectURL(done[0][1])}">`:'')+`<p><button class="go" id="dl">${done.length>1?'Tải tất cả (ZIP)':'Tải ảnh'}</button></p>`);
$('#dl').onclick=async()=>{if(done.length===1)return save(done[0][1],done[0][0]);const z=new JSZip();done.forEach(x=>z.file(...x));save(await z.generateAsync({type:'blob'}),'anh-da-nen.zip')}})}});

// 3. Tách nền: tiến độ, đổi màu nền ảnh thẻ
Object.assign(tools[2],{d:'Tách nền bằng AI, thay nền trắng, xanh, đỏ',
h:'<p>Lần đầu tải mô hình AI (vài chục MB), nên dùng Wi-Fi.</p>'+row(box('Nền mới',sel('bg',[['','Trong suốt'],['#ffffff','Trắng'],['#2f6fd6','Xanh (ảnh thẻ)'],['#d32f2f','Đỏ'],['x','Màu tự chọn']])),box('Màu tự chọn','<input id="bgc" type="color" value="#9ad0c2">'))+drop('image/*'),
init(){let last,cut,run=0;zone(async([f])=>{const id=++run;if(f!==last){say('Đang chuẩn bị…');
const m=await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm');
const out=await m.removeBackground(f,{progress:(k,a,t)=>{if(id===run&&t)say(`Đang xử lý ${Math.round(a/t*100)}%…`)}});if(id!==run)return;cut=out;last=f}
const im=await createImageBitmap(cut),c=document.createElement('canvas'),g=c.getContext('2d'),col=$('#bg').value==='x'?$('#bgc').value:$('#bg').value;
c.width=im.width;c.height=im.height;if(col){g.fillStyle=col;g.fillRect(0,0,c.width,c.height)}g.drawImage(im,0,0);
result(await toBlob(c,'image/png'),base(f)+'-tach-nen.png','Đã tách nền. Đổi "Nền mới" để thay màu ngay.')})}});

// 4. Lương: Gross↔Net, phụ cấp miễn thuế, chi phí công ty
Object.assign(tools[4],{n:'Tính lương Gross ↔ Net',d:'Hai chiều, thuế 5 bậc, chi phí công ty',
h:row(box('Chiều tính',sel('dir',[['gn','Gross → Net'],['ng','Net → Gross']])),box('Lương / tháng (đ)','<input id="g" class="money" inputmode="numeric" value="30.000.000">'),box('Lương đóng BH (bỏ trống = gross)','<input id="ib" class="money" inputmode="numeric">'),box('Phụ cấp miễn thuế, không đóng BH (đ)','<input id="pc" class="money" inputmode="numeric" value="0">'),box('Người phụ thuộc',num('np',0)),box('Vùng',sel('v',[[5310000,'I'],[4730000,'II'],[4140000,'III'],[3700000,'IV']]))),
init(){const one=g=>{const ib=money('#ib')||g,a=Math.min(ib,50600000),u=Math.min(ib,20*$('#v').value),np=Math.max(0,Math.floor(dec('#np'))),x=a*.08,y=a*.015,z=u*.01,gc=15500000+6200000*np,tn=Math.max(0,g-x-y-z-gc);
let tax=0,lo=0;for(const[hi,r]of[[1e7,.05],[3e7,.1],[6e7,.2],[1e8,.3],[Infinity,.35]]){tax+=Math.max(0,Math.min(tn,hi)-lo)*r;lo=hi}
return{g,x,y,z,gc,tn,tax,net:g-x-y-z-tax,cty:g+a*.175+a*.03+u*.01}};
const calc=()=>{const v=money('#g'),al=money('#pc'),ng=$('#dir').value==='ng';if(!v)return say('Nhập mức lương.');let o=one(v);
if(ng){let l=0,h=v*3+1e8;for(let i=0;i<60;i++){const m=(l+h)/2;one(m).net<v?l=m:h=m}o=one(Math.round(h))}
say(`<p>${ng?'Lương Gross cần thoả thuận':'Thực nhận mỗi tháng (gồm phụ cấp)'}</p><p class="big">${vnd(ng?o.g:o.net+al)}</p>`+table([['Lương gross',o.g],['BHXH 8%',o.x],['BHYT 1,5%',o.y],['BHTN 1%',o.z],['Giảm trừ gia cảnh',o.gc],['Thu nhập tính thuế',o.tn],['Thuế TNCN',o.tax],['Thực nhận + phụ cấp',o.net+al],['Thực nhận cả năm (12 tháng)',(o.net+al)*12],['Công ty chi / tháng',o.cty+al]].map(r=>[r[0],vnd(r[1])]))+'<p><small>Ước tính cho cá nhân cư trú là người lao động Việt Nam. Chi phí công ty gồm BHXH 17,5%, BHYT 3%, BHTN 1%, chưa gồm kinh phí công đoàn.</small></p>')};
$('#panel').oninput=$('#panel').onchange=calc;calc()}});

// 5. BMI + BMR, năng lượng, vòng eo
Object.assign(tools[5],{d:'BMI, BMR, năng lượng mỗi ngày, vòng eo',
h:row(box('Giới tính',sel('sx',[['m','Nam'],['f','Nữ']])),box('Tuổi',num('ag',30)),box('Chiều cao (cm)',num('cm',168)),box('Cân nặng (kg)',num('kg',60)),box('Vòng eo (cm, tuỳ chọn)',num('we','')),box('Vận động',sel('ac',[[1.2,'Ít vận động'],[1.375,'Nhẹ (1–3 buổi/tuần)'],[1.55,'Vừa (3–5 buổi)'],[1.725,'Nhiều (6–7 buổi)']]))),
init(){const calc=()=>{let h=dec('#cm');if(h<3)h*=100;const m=h/100,w=dec('#kg'),age=dec('#ag'),b=w/m/m,we=dec('#we');if(!(b>0&&isFinite(b)))return say('Nhập chiều cao và cân nặng.');
if(age&&age<18)return say('Người dưới 18 tuổi cần đánh giá BMI theo biểu đồ tăng trưởng. Hãy hỏi bác sĩ.');
const r=+b.toFixed(1),bmr=10*w+6.25*h-5*age+($('#sx').value==='m'?5:-161);
say(`<p class="big">${r}</p><p>${r<18.5?'Thiếu cân':r<23?'Bình thường':r<25?'Thừa cân':'Béo phì'}</p>`+table([['Cân nặng phù hợp',`${(18.5*m*m).toFixed(1)} – ${(22.9*m*m).toFixed(1)} kg`],['BMR (năng lượng nghỉ)',Math.round(bmr)+' kcal/ngày'],['Năng lượng duy trì cân',Math.round(bmr*$('#ac').value)+' kcal/ngày'],...(we?[['Eo / chiều cao',(we/h).toFixed(2)+(we/h<.5?' (ổn)':' (nên theo dõi)')]]:[])])+'<p><small>Chỉ để tham khảo, không thay cho tư vấn y tế. Không áp dụng khi mang thai.</small></p>')};$('#panel').oninput=$('#panel').onchange=calc;calc()}});

// 6. Lãi vay: lịch trả nợ + tải CSV
const vay=tools[6].init;
tools[6].init=function(){vay();const base0=$('#panel').oninput;const sched=()=>{const P=money('#va'),r=dec('#ls')/1200,n=Math.floor(dec('#th'));if(!(P>0&&r>=0&&n>0&&n<=600))return;
const deu=$('#kv').value==='deu',A=r?P*r/(1-(1+r)**-n):P/n;let du=P;const a=[];for(let i=1;i<=n;i++){const l=du*r,g=deu?A-l:P/n;du-=g;a.push([i,g,l,g+l,Math.max(0,du)].map(Math.round))}
const head=['Kỳ','Gốc','Lãi','Phải trả','Còn nợ'];$('#out').insertAdjacentHTML('beforeend',`<div class="tb"><table><tr>${head.map(x=>'<th>'+x).join('')}${a.map(x=>'<tr>'+x.map(v=>'<td>'+v.toLocaleString('vi-VN')).join('')).join('')}</table></div><p><button id="csv">Tải lịch trả nợ (Excel/CSV)</button></p>`);
$('#csv').onclick=()=>save(new Blob(['\ufeff'+[head,...a].map(x=>x.join(',')).join('\n')],{type:'text/csv'}),'lich-tra-no.csv')};
$('#panel').oninput=$('#panel').onchange=e=>{base0(e);sched()};sched()};

// 8. Đếm chữ: thêm công cụ sửa văn bản
tools[8].h+='<div class="acts">'+[['up','IN HOA'],['low','chữ thường'],['cap','Viết hoa đầu câu'],['sp','Xoá khoảng trắng thừa'],['cp','Sao chép']].map(x=>`<button data-a="${x[0]}">${x[1]}</button>`).join('')+'</div>';
tools[8].init=function(){const t=$('#tx'),calc=()=>{const v=t.value,w=(v.trim().match(/\S+/g)||[]).length;say(table([['Số từ',w],['Ký tự',[...v.normalize()].length],['Ký tự không khoảng trắng',[...v.normalize().replace(/\s/g,'')].length],['Số câu',(v.match(/[^.!?…\n]+/g)||[]).filter(s=>s.trim()).length],['Dòng',v?v.split('\n').length:0],['Thời gian đọc',Math.ceil(w/200)+' phút']]))};
const act={up:v=>v.toLocaleUpperCase('vi'),low:v=>v.toLocaleLowerCase('vi'),cap:v=>v.toLocaleLowerCase('vi').replace(/(^|[.!?]\s+|\n\s*)(\p{L})/gu,(m,a,c)=>a+c.toLocaleUpperCase('vi')),sp:v=>v.replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim()};
document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{if(b.dataset.a==='cp')navigator.clipboard.writeText(t.value);else{t.value=act[b.dataset.a](t.value);calc()}});t.oninput=calc;calc()};

window.PAGE===undefined?(chips(),grid(),route()):show(tools[PAGE]);
