/* Banner dùng chung cho mọi trang Đồ Nghề Số */
(()=>{const base=document.currentScript.src.replace(/banner\.js.*$/,'');
const conv=['pdf-sang-word|PDF sang Word|📝','word-sang-pdf|Word sang PDF|📝','pdf-sang-excel|PDF sang Excel|📊','excel-sang-pdf|Excel sang PDF|📊','pdf-sang-pptx|PDF sang PowerPoint|📽️','pptx-sang-pdf|PowerPoint sang PDF|📽️','anh-sang-pdf|Ảnh sang PDF|🖼️','jpg-sang-pdf|JPG sang PDF|🖼️','png-sang-pdf|PNG sang PDF|🖼️','pdf-sang-jpg|PDF sang JPG|🖼️','pdf-sang-png|PDF sang PNG|🖼️','anh-sang-jpg|Hình ảnh sang JPG|🖼️','anh-sang-word|Ảnh sang Word (OCR)|🔎','heic-sang-jpg|HEIC sang JPG|📱','pdf-sang-txt|PDF sang TXT|📄','pdf-sang-epub|PDF sang EPUB|📚','pdf-sang-svg|PDF sang SVG|✒️','pdf-sang-dxf|PDF sang DXF|📐','dxf-sang-pdf|DXF (CAD) sang PDF|📐','html-sang-pdf|HTML sang PDF|🌐'];
const other=['nen-anh|Nén và đổi định dạng ảnh|🗜️','tach-nen|Tách nền ảnh|✂️','tao-ma-qr|Tạo mã QR|🔳','tinh-luong-net|Tính lương Gross ra Net, thuế TNCN|💰','tinh-bmi|Tính BMI|⚖️','tinh-lai-vay|Tính lãi vay|🏠','tao-mat-khau|Tạo mật khẩu mạnh|🔐','dem-chu|Đếm chữ|🔤','lich-tet|Lịch Tết 2027, lịch âm dương vạn niên|🧧','chuyen-doi-pdf|Tất cả công cụ chuyển đổi PDF|🧰'];
const all=[...conv,...other].map(x=>x.split('|'));
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
const link=(f,t,i)=>`<a href="${base}${f}.html"><span>${i}</span>${t}</a>`;
document.head.insertAdjacentHTML('beforeend',`<style>
.dn{position:relative;z-index:5;color:#fff;background:radial-gradient(420px 220px at 92% 0,#ff4fa0aa,transparent),radial-gradient(420px 240px at 0 100%,#00b7ff66,transparent),linear-gradient(120deg,#161a5e,#4330d8 55%,#8b23b8);border-bottom:5px solid #ffc933;font:15px/1.5 'Be Vietnam Pro',system-ui,sans-serif}
.dn-w{max-width:1080px;margin:auto;padding:14px 16px 16px}.dn a{color:#fff;text-decoration:none}
.dn-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.dn .dn-logo{display:flex;align-items:center;gap:10px;margin-right:auto}
.dn-logo i{font-style:normal;font-size:28px;width:52px;height:52px;display:grid;place-items:center;border-radius:16px;background:linear-gradient(150deg,#ffe45c,#ff9d00);box-shadow:0 6px 16px #0006}
.dn-logo b{display:block;font-size:26px;font-weight:800;line-height:1.15;color:#ffe45c;text-shadow:0 3px 0 #0005}.dn-logo small{display:block;font-size:12px;opacity:.9}
.dn .dn-tet{background:#d5101f;border:2px solid #ffd23f;border-radius:99px;padding:6px 14px;font-weight:800;color:#ffe45c}
.dn-row{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap}.dn-find{position:relative;flex:1 1 260px}
.dn input[type=search]{width:100%;border:3px solid #ffc933;border-radius:14px;padding:12px 16px;font:inherit;font-size:16px;background:#fff;color:#141a33}
.dn-res{position:absolute;left:0;right:0;top:calc(100% + 6px);background:#fff;border-radius:14px;box-shadow:0 18px 40px #0007;max-height:330px;overflow:auto;z-index:20}
.dn .dn-res a,.dn-res p{display:flex;gap:10px;padding:10px 16px;color:#141a33;border-bottom:1px solid #eee;margin:0}.dn .dn-res a:hover,.dn .dn-res a:focus{background:#fff1c2}
.dn-nav{display:flex;gap:8px;overflow-x:auto;margin-top:12px;padding-bottom:2px}.dn-nav a{display:flex;gap:6px;white-space:nowrap;font-size:13px;font-weight:700;padding:7px 13px;border-radius:99px;background:#ffffff22;border:1px solid #ffffff44}.dn-nav a:hover,.dn-nav a[aria-current]{background:#ffc933;color:#241500}
@media(min-width:760px){.dn-nav{flex-wrap:wrap}}
.dn+header.hero{border-radius:0 0 28px 28px;padding:4px 0 22px}
</style>`);
const b=document.createElement('nav');b.className='dn';b.setAttribute('aria-label','Đồ Nghề Số');
const here=location.pathname.split('/').pop();
const quick=['chuyen-doi-pdf','pdf-sang-word','anh-sang-pdf','nen-anh','tach-nen','tao-ma-qr','tinh-luong-net','tinh-lai-vay','lich-tet'];
b.innerHTML=`<div class="dn-w"><div class="dn-top"><a class="dn-logo" href="${base}index.html"><i>🧰</i><span><b>Đồ Nghề Số</b><small>Công cụ miễn phí, không cần đăng nhập</small></span></a><a class="dn-tet" href="${base}lich-tet.html">🧧 Đón Tết 2027</a></div>
<div class="dn-row"><div class="dn-find"><input type="search" placeholder="Bạn cần công cụ gì? Gõ: word, ảnh, lương, lịch…" aria-label="Tìm công cụ"><div class="dn-res" hidden></div></div></div>
<div class="dn-nav">${quick.map(f=>{const t=all.find(x=>x[0]===f);return link(f,f==='chuyen-doi-pdf'?'Chuyển đổi PDF':f==='lich-tet'?'Lịch Tết':f==='tinh-luong-net'?'Lương Net':t[1],t[2])}).join('')}</div></div>`;
b.querySelector('.dn-nav a[href$="/'+(here||'index.html')+'"]')?.setAttribute('aria-current','page');
document.body.prepend(b);
const q=b.querySelector('input'),res=b.querySelector('.dn-res');
const find=()=>{const k=plain(q.value.trim()).split(/\s+/);const hit=all.filter(t=>k.every(w=>plain(t[1]+' '+t[0]).includes(w)));res.hidden=!q.value.trim();res.innerHTML=hit.map(t=>link(...t)).join('')||'<p>Chưa có công cụ này. Thử từ khoá khác.</p>'};
q.oninput=q.onfocus=find;
q.onkeydown=e=>{if(e.key==='Enter')res.querySelector('a')?.click();if(e.key==='Escape')res.hidden=true};
addEventListener('click',e=>{if(!e.target.closest('.dn-find'))res.hidden=true});
/* gộp phần đầu cũ vào banner */
const theme=document.getElementById('theme'),home=!!document.getElementById('cvgrid'),pick=home&&document.querySelector('header .pick'),old=document.querySelector('header.hero');
if(theme){theme.style.cssText='background:#ffffff22;border:0;color:#fff';b.querySelector('.dn-top').append(theme)}
if(pick)b.querySelector('.dn-row').append(pick);
if(old){old.querySelector('.top')?.remove();if(home)old.remove()}
})();

/* Đo lường quảng cáo: dán mã GA4 (G-XXXXXXXXXX) vào GA. Để trống thì không tải gì. */
(()=>{const GA='';if(!GA)return;
window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',GA);
document.head.append(Object.assign(document.createElement('script'),{async:true,src:'https://www.googletagmanager.com/gtag/js?id='+GA}));
const tool=location.pathname.split('/').pop().replace('.html','')||'index';
const ev=n=>gtag('event',n,{cong_cu:tool});
addEventListener('click',e=>{if(e.target.closest?.('a[download]'))ev('tai_ve')},true);
addEventListener('change',e=>{if(e.target.type==='file'&&e.target.files.length)ev('chon_tep')},true);
})();
