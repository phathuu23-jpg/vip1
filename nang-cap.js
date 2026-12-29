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
init(){const one=g=>{const ib=Math.max(0,money('#ib'))||g,a=Math.min(ib,50600000),u=Math.min(ib,20*$('#v').value),np=Math.max(0,Math.floor(dec('#np'))),x=a*.08,y=a*.015,z=u*.01,gc=15500000+6200000*np,tn=Math.max(0,g-x-y-z-gc);
let tax=0,lo=0;for(const[hi,r]of[[1e7,.05],[3e7,.1],[6e7,.2],[1e8,.3],[Infinity,.35]]){tax+=Math.max(0,Math.min(tn,hi)-lo)*r;lo=hi}
return{g,x,y,z,gc,tn,tax,net:g-x-y-z-tax,cty:g+a*.175+a*.03+u*.01}};

const ex=o=>{const tx=t=>{let v=0,lo=0;const a=[];[[1e7,5],[3e7,10],[6e7,20],[1e8,30],[Infinity,35]].forEach(([hi,r],i)=>{const p=Math.max(0,Math.min(t,hi)-lo);if(p){v+=p*r/100;a.push([`Bậc ${i+1}: ${vnd(p)} × ${r}%`,vnd(p*r/100)])}lo=hi});return[v,a]};
let h=tx(o.tn)[1].length?'<h3>Thuế theo từng bậc</h3>'+table(tx(o.tn)[1]):'';
const gio=o.g/(Math.max(1,dec('#nc')||26)*8),ot=[['o1',1.5],['o2',2],['o3',3],['o4',2.1]].reduce((t,[id,k])=>t+Math.max(0,dec('#'+id))*k*gio,0);
if(ot)h+='<h3>Tăng ca</h3>'+table([['Lương một giờ',vnd(gio)],['Tiền tăng ca (miễn thuế)',vnd(ot)],['Thực nhận gồm tăng ca',vnd(o.net+Math.max(0,money('#pc'))+ot)]]);
const th=Math.max(0,money('#tet'));if(th){const t=tx(Math.max(0,o.g+th-o.x-o.y-o.z-o.gc))[0]-o.tax;h+='<h3>Thưởng Tết</h3>'+table([['Thuế tăng thêm trong tháng nhận thưởng',vnd(t)],['Thưởng thực nhận',vnd(th-t)]])}
const g2=money('#g2');if(g2>0){const q=one(g2),d=q.net-o.net;h+='<h3>So sánh hai mức lương</h3>'+table([['Thực nhận mức hiện tại',vnd(o.net)],['Thực nhận mức so sánh',vnd(q.net)],['Chênh lệch mỗi tháng',(d<0?'−':'+')+vnd(Math.abs(d))],['Chênh lệch 12 tháng',(d<0?'−':'+')+vnd(Math.abs(d)*12)]])}
$('#out').insertAdjacentHTML('beforeend',h)};
const calc=()=>{const v=money('#g'),al=Math.max(0,money('#pc')),ng=$('#dir').value==='ng';if(!(v>0))return say('Nhập mức lương lớn hơn 0.');let o=one(v);
if(ng){let l=0,h=v*3+1e8;for(let i=0;i<60;i++){const m=(l+h)/2;one(m).net<v?l=m:h=m}o=one(Math.round(h))}
say(`<p>${ng?'Lương Gross cần thoả thuận':'Thực nhận mỗi tháng (gồm phụ cấp)'}</p><p class="big">${vnd(ng?o.g:o.net+al)}</p>`+table([['Lương gross',o.g],['BHXH 8%',o.x],['BHYT 1,5%',o.y],['BHTN 1%',o.z],['Giảm trừ gia cảnh',o.gc],['Thu nhập tính thuế',o.tn],['Thuế TNCN',o.tax],['Thực nhận + phụ cấp',o.net+al],['Thực nhận cả năm (12 tháng)',(o.net+al)*12],['Công ty chi / tháng',o.cty+al]].map(r=>[r[0],vnd(r[1])]))+'<p><small>Ước tính cho cá nhân cư trú là người lao động Việt Nam. Chi phí công ty gồm BHXH 17,5%, BHYT 3%, BHTN 1%, chưa gồm kinh phí công đoàn.</small></p>');ex(o)};
$('#panel').oninput=$('#panel').onchange=calc;calc()}});

tools[4].h+='<details><summary>Tăng ca, thưởng Tết, so sánh lương</summary>'+row(box('Ngày công / tháng',num('nc',26)),box('Giờ tăng ca ngày thường (150%)',num('o1','')),box('Giờ tăng ca ngày nghỉ tuần (200%)',num('o2','')),box('Giờ tăng ca ngày lễ (300%)',num('o3','')),box('Giờ tăng ca đêm ngày thường (210%)',num('o4','')),box('Thưởng Tết (đ)','<input id="tet" class="money" inputmode="numeric">'),box('Lương gross muốn so sánh (đ)','<input id="g2" class="money" inputmode="numeric">'))+'</details>';

// 5. BMI + BMR, năng lượng, vòng eo
Object.assign(tools[5],{d:'BMI, BMR, năng lượng mỗi ngày, vòng eo',
h:row(box('Giới tính',sel('sx',[['m','Nam'],['f','Nữ']])),box('Tuổi',num('ag',30)),box('Chiều cao (cm)',num('cm',168)),box('Cân nặng (kg)',num('kg',60)),box('Vòng eo (cm, tuỳ chọn)',num('we','')),box('Vận động',sel('ac',[[1.2,'Ít vận động'],[1.375,'Nhẹ (1–3 buổi/tuần)'],[1.55,'Vừa (3–5 buổi)'],[1.725,'Nhiều (6–7 buổi)']]))),
init(){const calc=()=>{let h=dec('#cm');if(h<3)h*=100;const m=h/100,w=dec('#kg'),age=dec('#ag'),b=w/m/m,we=dec('#we');if(!(h>0&&w>0&&age>=0&&isFinite(b)))return say('Nhập chiều cao và cân nặng.');
if(age&&age<18)return say('Người dưới 18 tuổi cần đánh giá BMI theo biểu đồ tăng trưởng. Hãy hỏi bác sĩ.');
const r=+b.toFixed(1),bmr=10*w+6.25*h-5*age+($('#sx').value==='m'?5:-161);
say(`<p class="big">${r}</p><p>${r<18.5?'Thiếu cân':r<23?'Bình thường':r<25?'Thừa cân':'Béo phì'}</p>`+table([['Cân nặng phù hợp',`${(18.5*m*m).toFixed(1)} – ${(22.9*m*m).toFixed(1)} kg`],['BMR (năng lượng nghỉ)',Math.round(bmr)+' kcal/ngày'],['Năng lượng duy trì cân',Math.round(bmr*$('#ac').value)+' kcal/ngày'],...(we?[['Eo / chiều cao',(we/h).toFixed(2)+(we/h<.5?' (ổn)':' (nên theo dõi)')]]:[])])+'<p><small>Chỉ để tham khảo, không thay cho tư vấn y tế. Không áp dụng khi mang thai.</small></p>')};$('#panel').oninput=$('#panel').onchange=calc;calc()}});

// 6. Lãi vay: ưu đãi + thả nổi, dư nợ hôm nay, tất toán sớm, so sánh 2 gói
const pkg=(p,t)=>box(`Lãi ưu đãi ${t} (%/năm)`,num(p+'1',t==='A'?7:8))+box(`Số tháng ưu đãi ${t}`,num(p+'m',t==='A'?12:24))+box(`Lãi thả nổi ${t} (%/năm)`,num(p+'2',t==='A'?11:10.5));
Object.assign(tools[6],{d:'Lãi thả nổi, dư nợ hôm nay, trả trước hạn',
h:row(box('Số tiền vay (đ)','<input id="va" class="money" inputmode="numeric" value="500.000.000">'),box('Thời hạn (tháng)',num('th',120)),box('Cách trả',sel('kv',[['giam','Dư nợ giảm dần'],['deu','Trả đều hàng tháng']])),box('Ngày giải ngân (tuỳ chọn)','<input id="nv" type="date">'))+row(pkg('a','A'))+row(box('Tất toán sau kỳ thứ (tuỳ chọn)',num('tt','')),box('Phí trả trước hạn (%)',num('phi',2)))+'<details><summary>So sánh với gói vay B</summary>'+row(pkg('b','B'))+'</details>',
init(){const plan=(p,P,n,deu)=>{let du=P;const a=[];for(let i=1;i<=n;i++){const left=n-i+1,r=Math.max(0,dec('#'+p+(i<=dec('#'+p+'m')?'1':'2')))/1200,l=du*r,g=i===n?du:deu?(r?du*r/(1-(1+r)**-left)-l:du/left):P/n;du-=g;a.push([i,g,l,g+l,Math.max(0,du)])}return a};
const sum=a=>a.reduce((t,x)=>t+x[2],0);
const calc=()=>{const P=money('#va'),n=Math.floor(dec('#th')),deu=$('#kv').value==='deu';if(!(P>0&&n>0&&n<=600))return say('Nhập số tiền và thời hạn (tối đa 600 tháng).');
const a=plan('a',P,n,deu),m=Math.min(n,Math.max(0,Math.floor(dec('#am')))),info=[['Kỳ đầu phải trả',vnd(a[0][3])]];
if(m<n)info.push([`Kỳ ${m+1} (hết ưu đãi)`,vnd(a[m][3])]);info.push(['Tổng tiền lãi',vnd(sum(a))],['Tổng gốc và lãi',vnd(P+sum(a))]);
if($('#nv').value){const d=new Date($('#nv').value+'T00:00'),t=new Date();let k=(t.getFullYear()-d.getFullYear())*12+t.getMonth()-d.getMonth();if(t.getDate()<d.getDate())k--;k=Math.min(n,Math.max(0,k));info.push([`Dư nợ ước tính hôm nay (đã qua ${k} kỳ)`,vnd(k?a[k-1][4]:P)])}
const k=Math.floor(dec('#tt'));if(k>0&&k<n){const du=a[k-1][4],fee=du*Math.max(0,dec('#phi'))/100;info.push([`Cần trả để tất toán sau kỳ ${k}`,vnd(du+fee)],['Trong đó phí',vnd(fee)],['Tiết kiệm sau phí',vnd(sum(a.slice(k))-fee)])}
let cmp='';if($('#panel details').open){const b=plan('b',P,n,deu),d=sum(a)-sum(b);cmp=`<p><b>${Math.abs(d)<1?'Hai gói tốn lãi như nhau':`Gói ${d>0?'B':'A'} ít lãi hơn ${vnd(Math.abs(d))}`}</b> (tổng lãi A: ${vnd(sum(a))}, B: ${vnd(sum(b))}; chưa tính phí)</p>`}
const head=['Kỳ','Gốc','Lãi','Phải trả','Còn nợ'],rows=a.map(x=>x.map(Math.round));
say(table(info)+cmp+`<div class="tb"><table><tr>${head.map(x=>'<th>'+x).join('')}${rows.map(x=>'<tr>'+x.map(v=>'<td>'+v.toLocaleString('vi-VN')).join('')).join('')}</table></div><p><button id="csv">Tải lịch trả nợ (CSV)</button></p><p><small>Gói A. Ước tính theo tháng, lãi thả nổi giả định không đổi. Ngân hàng có thể tính theo ngày nên số sẽ chênh.</small></p>`);
$('#csv').onclick=()=>save(new Blob(['\ufeff'+[head,...rows].map(x=>x.join(',')).join('\n')],{type:'text/csv'}),'lich-tra-no.csv')};
$('#panel').oninput=$('#panel').onchange=calc;$('#panel details').ontoggle=calc;calc()}});

// 8. Đếm chữ: thêm công cụ sửa văn bản
tools[8].h+='<div class="acts">'+[['up','IN HOA'],['low','chữ thường'],['cap','Viết hoa đầu câu'],['sp','Xoá khoảng trắng thừa'],['cp','Sao chép']].map(x=>`<button data-a="${x[0]}">${x[1]}</button>`).join('')+'</div>';
tools[8].init=function(){const t=$('#tx'),calc=()=>{const v=t.value,w=(v.trim().match(/\S+/g)||[]).length;say(table([['Số từ',w],['Ký tự',[...v.normalize()].length],['Ký tự không khoảng trắng',[...v.normalize().replace(/\s/g,'')].length],['Số câu',(v.match(/[^.!?…\n]+/g)||[]).filter(s=>s.trim()).length],['Dòng',v?v.split('\n').length:0],['Thời gian đọc',Math.ceil(w/200)+' phút']]))};
const act={up:v=>v.toLocaleUpperCase('vi'),low:v=>v.toLocaleLowerCase('vi'),cap:v=>v.toLocaleLowerCase('vi').replace(/(^|[.!?]\s+|\n\s*)(\p{L})/gu,(m,a,c)=>a+c.toLocaleUpperCase('vi')),sp:v=>v.replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim()};
document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{if(b.dataset.a==='cp')navigator.clipboard.writeText(t.value);else{t.value=act[b.dataset.a](t.value);calc()}});t.oninput=calc;calc()};

// 7. BMI: lời khuyên ăn uống, vận động theo mức
const bmi=tools[5].init;
tools[5].init=function(){bmi();const calc=$('#panel').oninput;
const advise=()=>{let h=dec('#cm');if(h<3)h*=100;const w=dec('#kg'),age=dec('#ag'),b=+(w/(h/100)**2).toFixed(1);
if(!(h>0&&w>0&&b>0&&isFinite(b))||(age&&age<18))return;
const bmr=10*w+6.25*h-5*age+($('#sx').value==='m'?5:-161),tdee=bmr*$('#ac').value,r=n=>Math.round(n/50)*50,k=b<18.5?0:b<23?1:b<25?2:3;
const A=[
['Tăng cân từ từ',age?`Khoảng ${r(tdee+300)}–${r(tdee+500)} kcal/ngày`:'',['Ăn 3 bữa chính và 2–3 bữa phụ, không bỏ bữa','Thêm trứng, sữa, sữa chua, thịt, cá, đậu, các loại hạt, bơ','Tập tạ hoặc bài kháng lực 2–3 buổi/tuần để tăng cơ'],['Phở bò thêm trứng, 1 ly sữa','Cơm, cá kho, đậu phụ, rau xào, trái cây','Cơm, thịt gà, canh, rau; tối muộn thêm sữa chua và hạt'],'Nên đi khám nếu sụt cân không rõ lý do, mệt nhiều hoặc BMI dưới 17.'],
['Giữ cân hiện tại',age?`Khoảng ${r(tdee)} kcal/ngày`:'',['Mỗi bữa: nửa đĩa rau, một phần tư đạm, một phần tư tinh bột','Đổi món thường xuyên, hạn chế nước ngọt và đồ chiên'],['Bánh mì trứng, trái cây','Cơm vừa phải, thịt nạc, canh rau','Cơm hoặc bún, cá, rau luộc'],'Khám sức khoẻ định kỳ.'],
['Giảm cân nhẹ nhàng',age?`Khoảng ${r(Math.max(bmr,tdee-400))} kcal/ngày`:'',['Giảm bớt cơm, tăng rau và đạm nạc (cá, ức gà, đậu phụ)','Bỏ dần nước ngọt, trà sữa, đồ chiên','Đi bộ nhanh mỗi ngày, thêm 2 buổi tập kháng lực'],['Yến mạch hoặc khoai lang, trứng luộc','Nửa đến một bát cơm, cá hấp, nhiều rau','Ức gà hoặc đậu phụ, canh rau, ít tinh bột'],'Giảm từ từ. Đo thêm vòng eo, huyết áp, đường huyết khi khám.'],
['Giảm cân có theo dõi',age?`Khoảng ${r(Math.max(bmr,tdee-500))} kcal/ngày`:'',['Ăn đúng bữa, không nhịn ăn, không dùng thuốc giảm cân trôi nổi','Ưu tiên rau, đạm nạc; hạn chế rượu bia, đồ ngọt, đồ chiên','Bắt đầu bằng đi bộ, bơi, đạp xe để đỡ đau khớp'],['Sữa chua không đường, trứng, trái cây ít ngọt','Nửa bát cơm gạo lứt, cá, nhiều rau','Canh rau, thịt nạc hoặc đậu phụ'],'Nên gặp bác sĩ hoặc chuyên gia dinh dưỡng để kiểm tra huyết áp, đường huyết, mỡ máu.']][k];
const li=a=>'<ul style="text-align:left;padding-left:20px">'+a.map(x=>'<li>'+x).join('')+'</ul>';
$('#out').insertAdjacentHTML('beforeend',`<div style="text-align:left;margin-top:16px"><h3>Bạn nên làm gì: ${A[0].toLowerCase()}</h3><p><b>${A[1]}</b></p>${li(A[2])}<p><b>Gợi ý một ngày</b></p>${li(['Sáng: '+A[3][0],'Trưa: '+A[3][1],'Tối: '+A[3][2]])}<p><b>Ai cũng nên</b></p>${li(['Ít nhất 400 g rau, trái cây mỗi ngày','Dưới 5 g muối mỗi ngày (kể cả nước mắm, hạt nêm)','Vận động vừa 150–300 phút mỗi tuần','Ngủ đủ, uống đủ nước'])}<p>${A[4]}</p><p><small>Gợi ý chung theo nguyên tắc của WHO, không thay cho tư vấn y tế. Người có bệnh nền, mang thai, cho con bú hoặc từng rối loạn ăn uống cần hỏi bác sĩ trước.</small></p></div>`)};
$('#panel').oninput=$('#panel').onchange=()=>{calc();advise()};advise()};

window.PAGE===undefined?(chips(),grid(),route()):show(tools[PAGE]);

// 9. PDF sang Word: dùng bộ chuyển đổi mới (chuyen-doi.js), thêm lưới công cụ ở trang chủ
if(window.CD){
Object.assign(tools[0],{d:'Ra tệp .docx sửa được, có OCR cho bản scan',h:'<div id="cvm"></div>',init(){CD.mount($('#cvm'),'pdf-word')}});
if(document.getElementById('cvgrid'))CD.grid(document.getElementById('cvgrid'));
window.PAGE===undefined?(grid(),route()):PAGE===0&&show(tools[0]);
}
