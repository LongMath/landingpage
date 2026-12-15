/* CR-EXAM-01: danh sách kỳ thi = mỗi hồ sơ đã duyệt một thẻ (không nhân bản theo năm). */
/* Tự nạp lại khi trình duyệt còn giữ shared.js / index.html bản cũ trong cache (GitHub Pages max-age 10 phút). */
if(window.OlympicHub&&window.OlympicHub.loadAll)(function(){'use strict';var H=window.OlympicHub;var all=[],root=document.getElementById('entries');
function $(id){return document.getElementById(id)||{value:'',checked:false,textContent:'',addEventListener:function(){}}}
var g=$('grade'),q=$('query'),when=$('when'),fPaper=$('f-paper'),fPdf=$('f-pdf'),count=$('result-count');
function empty(message,sub){root.className='empty';root.textContent='';root.appendChild(H.node('div','','✦'));root.appendChild(H.node('strong','',message));root.appendChild(H.node('p','',sub||'Lịch thi sẽ xuất hiện tại đây khi đã đối chiếu với nguồn chính thức. Trong lúc chờ, học sinh có thể bắt đầu luyện thi Olympic.'));root.appendChild(H.link('/app/luyen-thi-olympic.html','Luyện thi Olympic →','action'))}
function inRange(r,k){return !!r&&k>=r[0]&&k<=r[1]}
function gradeMatch(p,k){if(!k)return true;k=Number(k);if(inRange(H.gradeRange(p.grades),k))return true;if(p.khoi_tu!=null&&p.khoi_den!=null&&k>=p.khoi_tu&&k<=p.khoi_den)return true;if((p.editions||[]).some(function(e){return inRange(H.gradeRange(e.grades),k)}))return true;return !!(p.bank&&p.bank.grades.indexOf(k)>=0)}
function whenMatch(p,w){if(!w)return true;var st=p.state.k;if(w==='sap')return st==='mo_dang_ky'||st==='sap_dien_ra';if(w==='da')return (p.editions||[]).some(function(e){return H.editionState(e).k==='da_dien_ra'});if(w==='chua')return st==='chua_cong_bo'||st==='chua_co_lich';return true}
function render(){root.textContent='';var k=g.value,term=q.value.trim().toLocaleLowerCase('vi-VN'),w=when.value;
 var shown=all.filter(function(p){return gradeMatch(p,k)&&whenMatch(p,w)&&(!term||(p.name+' '+(p.abbr||'')+' '+(p.code||'')).toLocaleLowerCase('vi-VN').indexOf(term)>=0)&&(!fPaper.checked||(p.bank&&p.bank.papers>0))&&(!fPdf.checked||(p.bank&&p.bank.docs>0))});
 count.textContent=all.length?shown.length+' / '+all.length+' kỳ thi':'';
 if(!shown.length){empty(all.length?'Không tìm thấy kỳ thi phù hợp':'Lịch thi chính thức đang cập nhật',all.length?'Thử bỏ bớt bộ lọc.':null);return}
 root.className='grid';
 shown.forEach(function(p){var card=H.node('article','card');
  card.appendChild(H.node('span','tag st-'+p.state.k,p.state.label.toUpperCase()));
  card.appendChild(H.node('h2','',p.name));
  if(p.tagline)card.appendChild(H.node('p','',p.tagline));
  var ed=p.current;
  var line=H.node('p','season-line');
  if(ed){line.textContent='Mùa thi '+p.season+': '+(ed.exam_date?'thi '+H.date(ed.exam_date):'chưa có ngày thi chính thức')+(ed.registration_deadline?' · hạn đăng ký '+H.date(ed.registration_deadline):'')}
  else line.textContent='Mùa thi '+p.season+': Chưa có thông báo chính thức cho mùa thi này.';
  card.appendChild(line);
  card.appendChild(H.node('p','','Khối: '+H.txt(p.grades,'Theo thể lệ')));
  var b=p.bank,bank=H.node('p','bank-line');
  if(b){bank.textContent=b.topics+' chuyên đề · '+b.papers+' đề luyện tương tác · '+(b.docs==null?'?':b.docs)+' đề PDF'}else bank.textContent='Kho ôn luyện đang được bổ sung';
  card.appendChild(bank);
  card.appendChild(H.link('./chi-tiet.html?id='+encodeURIComponent(p.slug)+(H.hasDemo()?'&demo=1':''),'Xem hồ sơ kỳ thi →'));
  root.appendChild(card)});
}
function readUrl(){var u=new URLSearchParams(location.search);if(/^[1-9]$|^1[0-2]$/.test(u.get('khoi')||''))g.value=u.get('khoi');if(u.get('q'))q.value=u.get('q');if(['sap','da','chua'].indexOf(u.get('loc'))>=0)when.value=u.get('loc');if(u.get('de')==='1')fPaper.checked=true;if(u.get('pdf')==='1')fPdf.checked=true}
function writeUrl(){var u=new URLSearchParams();if(g.value)u.set('khoi',g.value);if(q.value.trim())u.set('q',q.value.trim());if(when.value)u.set('loc',when.value);if(fPaper.checked)u.set('de','1');if(fPdf.checked)u.set('pdf','1');var s=u.toString();history.replaceState(null,'',location.pathname+(s?'?'+s:''))}
function onChange(){writeUrl();render()}
readUrl();
H.loadAll().then(function(d){
 all=d.profiles.map(function(p){var s=H.seasons(p);p.season=s.current;p.current=(p.editions||[]).filter(function(e){return e.season_year===s.current})[0]||null;p.state=p.current?H.editionState(p.current):H.editionState(null);return p});
 var rank={mo_dang_ky:0,sap_dien_ra:1,chua_co_lich:2,chua_cong_bo:3,tam_hoan:4,da_dien_ra:5,huy:6};
 all.sort(function(a,b){return (rank[a.state.k]-rank[b.state.k])||String((a.current&&a.current.exam_date)||'9999').localeCompare(String((b.current&&b.current.exam_date)||'9999'))||String(a.name).localeCompare(String(b.name),'vi')});
 render();
 return Promise.all(all.map(function(p){return H.bankFor(p).then(function(b){p.bank=b}).catch(function(){p.bank=null})})).then(render);
}).catch(function(){empty('Chưa thể tải lịch thi')});
[g,when,fPaper,fPdf].forEach(function(el){el.addEventListener('change',onChange)});q.addEventListener('input',onChange);
})();
else (function(){var s=document.createElement('script');s.src='./shared.js?v=20261215';s.onload=function(){var x=document.createElement('script');x.src='./list.js?v=20261215';document.body.appendChild(x)};document.body.appendChild(s)})();
