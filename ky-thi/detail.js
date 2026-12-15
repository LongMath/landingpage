/* CR-EXAM-01: trang hồ sơ kỳ thi. ?id=<mã hồ sơ, vd amo> hoặc URL cũ ?id=<slug mùa thi, vd amo-2026>; &nam=<năm>.
 * Thông tin mùa thi chỉ lấy từ chính mùa đó: năm chưa có thông báo thì ghi rõ, không dùng lịch/lệ phí/quy chế năm trước. */
/* Tự nạp lại khi trình duyệt còn giữ shared.js bản cũ trong cache (GitHub Pages max-age 10 phút). */
if(window.OlympicHub&&window.OlympicHub.loadAll)(function(){'use strict';var H=window.OlympicHub,root=document.getElementById('detail');
var qs=new URLSearchParams(location.search),id=(qs.get('id')||'').trim().toLowerCase(),namQ=Number(qs.get('nam'))||null;if(namQ&&(namQ<2000||namQ>2100))namQ=null;
var NONE='Chưa có thông báo chính thức';
var FIELD={exam_date:'Ngày thi',registration_deadline:'Hạn đăng ký',fee_vnd:'Lệ phí',fee_includes:'Lệ phí bao gồm',mode:'Hình thức',location:'Địa điểm',grades:'Khối dự thi',rules_specific:'Quy chế riêng',official_registration_url:'Link đăng ký',registration_status:'Tình trạng đăng ký',round_label:'Vòng thi',tai_lieu_moi:'Tài liệu mới',thong_bao_moi:'Thông báo mới'};
function add(parent,tag,cls,text){var x=H.node(tag,cls,text);parent.appendChild(x);return x}
function def(parent,pairs,fallback){var rows=pairs.filter(function(p){return p[2]!==false});if(!rows.length)return null;var dl=add(parent,'dl');rows.forEach(function(p){add(dl,'dt','',p[0]);add(dl,'dd','',H.txt(p[1],fallback))});return dl}
function block(parent,title,anchor){var b=add(parent,'section','detail-block');if(anchor)b.id=anchor;add(b,'h2','',title);return b}
function ext(parent,url,label,style){var u=H.safeUrl(url);if(!u)return false;var a=H.link(u,label,style||'action ghost');a.target='_blank';a.rel='noopener noreferrer';parent.appendChild(a);return true}
function fmtVal(field,v){if(v==null)return '—';if(typeof v==='object'&&!Array.isArray(v)){return v.title||v.url||JSON.stringify(v)}var s=String(v);if(field==='exam_date'||field==='registration_deadline')return H.date(s);if(field==='fee_vnd'&&/^\d+$/.test(s))return Number(s).toLocaleString('vi-VN')+'đ';return s}
function hrefSeason(p,y){var u=new URLSearchParams();u.set('id',p.slug);if(y)u.set('nam',y);if(H.hasDemo())u.set('demo','1');return './chi-tiet.html?'+u.toString()}

function seasonBlock(main,side,p,year,seas){
 var b=block(main,'Mùa thi '+year,'mua-thi');
 var tabs=add(b,'nav','season-tabs');tabs.setAttribute('aria-label','Chọn năm');
 seas.years.forEach(function(y){var ed=p.editions.filter(function(e){return e.season_year===y})[0];var a=add(tabs,'a','',String(y));a.href=hrefSeason(p,y);if(y===year)a.setAttribute('aria-current','true');add(a,'small','',ed?H.editionState(ed).label.split(' · ')[0]:'chưa có thông báo')});
 var eds=p.editions.filter(function(e){return e.season_year===year});
 var s=add(side,'div','panel');add(s,'h3','','Mùa thi '+year);
 if(!eds.length){
  var n=add(b,'div','notice');add(n,'b','','Chưa có thông báo chính thức cho mùa thi này.');
  add(n,'p','muted','Toán Bác Long chỉ đăng lịch thi, hạn đăng ký, lệ phí và quy chế của mùa '+year+' khi ban tổ chức công bố và đã được đối chiếu. Thông tin của các mùa trước không áp dụng cho mùa này.');
  var prev=p.editions.filter(function(e){return e.season_year<year}).pop();
  if(prev){var r=add(b,'div','resource');r.appendChild(H.link(hrefSeason(p,prev.season_year),'Xem mùa '+prev.season_year+' (đã qua) →','action ghost'))}
  add(s,'span','state st-chua_cong_bo','CHƯA CÓ THÔNG BÁO');add(s,'p','banner-note','Lịch thi, hạn đăng ký và lệ phí mùa '+year+' sẽ hiện tại đây sau khi có thông báo chính thức.');
  return null;
 }
 eds.forEach(function(e,i){var st=H.editionState(e),past=st.k==='da_dien_ra';
  var wrap=i?add(b,'div',''):b;if(i)add(wrap,'h3','',e.round_label||('Đợt '+(i+1)));
  add(wrap,'span','state st-'+st.k,st.label.toUpperCase());
  if(past)add(wrap,'div','warning','Mùa thi '+year+' đã diễn ra. Thông tin dưới đây chỉ để tra cứu, không áp dụng cho mùa sau.');
  def(wrap,[['Vòng thi',e.round_label,!!e.round_label],['Ngày thi',H.date(e.exam_date,NONE)],['Hạn đăng ký',H.date(e.registration_deadline,NONE)],['Khối dự thi',e.grades],['Hình thức',e.mode],['Địa điểm',e.location],['Lệ phí',H.money(e.fee_vnd)],['Lệ phí bao gồm',e.fee_includes,H.has(e.fee_includes)],['Tình trạng đăng ký',e.registration_status,H.has(e.registration_status)],['Quy chế riêng của mùa',e.rules_specific]],NONE);
  if(Array.isArray(e.timeline)&&e.timeline.length){add(wrap,'h3','','Các mốc thời gian');var tl=add(wrap,'ol','timeline');e.timeline.forEach(function(t){var li=add(tl,'li');add(li,'time','',H.date(t.date));add(li,'b','',H.txt(t.title));if(t.notes)add(li,'p','',t.notes)})}
  var steps=Array.isArray(e.registration_steps)?e.registration_steps:[];if(steps.length){add(wrap,'h3','','Các bước đăng ký');var ol=add(wrap,'ol');steps.forEach(function(x){add(ol,'li','',x)})}
  var res=add(wrap,'div','resource');if(!past)ext(res,e.official_registration_url,'Đăng ký tại trang BTC ↗','action');ext(res,e.source_url,'Nguồn của mùa thi ↗');
  add(wrap,'p','muted','Đối chiếu nguồn chính thức: '+H.date(e.verified_at,'—'));
  if(i===0){add(s,'span','state st-'+st.k,st.label.toUpperCase());[['Ngày thi',H.date(e.exam_date,NONE)],['Hạn đăng ký',H.date(e.registration_deadline,NONE)],['Hình thức',H.txt(e.mode,NONE)],['Lệ phí',H.money(e.fee_vnd)||NONE],['Xác minh',H.date(e.verified_at,'—')]].forEach(function(f){var el=add(s,'div','fact');add(el,'label','',f[0]);add(el,'b','',f[1])});
   if(!past&&!ext(s,e.official_registration_url,'Đăng ký tại trang BTC ↗','action')){}
   add(s,'p','banner-note','Chỉ chuyển khoản theo hướng dẫn của đơn vị tổ chức chính thức, không chuyển khoản qua Toán Bác Long.')}
 });
 return eds[0];
}

function bankBlock(main,side,p){
 var b=block(main,'04. Kho đề và luyện tập','kho-de');var box=add(b,'div','');add(box,'p','muted','Đang tải số liệu kho ôn luyện…');
 var code=encodeURIComponent(p.code||'');
 H.bankFor(p).then(function(k){box.textContent='';
  if(!k){add(box,'p','','Kho ôn luyện cho kỳ thi này đang được bổ sung.');var r0=add(box,'div','resource');r0.appendChild(H.link('/app/luyen-thi-olympic.html','Chuyên đề Olympic →','action'));r0.appendChild(H.link('/app/thu-vien-de.html','Thư viện đề →','action ghost'));return}
  var st=add(box,'div','stats');[[k.topics,'chuyên đề'],[k.papers,'đề luyện tương tác'],[k.docs==null?'–':k.docs,'đề PDF (Thư viện đề)'],[k.grades.length?k.grades[0]+(k.grades.length>1?'–'+k.grades[k.grades.length-1]:''):'–','khối / level hỗ trợ']].forEach(function(x){var d=add(st,'div','stat');add(d,'b','',String(x[0]));add(d,'span','',x[1])});
  if(k.levels.length){add(box,'p','muted','Bảng đề: '+k.levels.map(function(l){return l.ten}).join(' · '))}
  var r=add(box,'div','resource');
  if(k.topics)r.appendChild(H.link('/app/luyen-thi-olympic.html#'+code,'Chuyên đề Olympic '+p.code+' →','action'));
  if(k.luyenDe)r.appendChild(H.link('/app/thi-thu.html?loai=luyen_de&ky_thi='+code,'Luyện đề ('+k.luyenDe+') →','action ghost'));
  if(k.thiThu)r.appendChild(H.link('/app/thi-thu.html?loai=thi_thu&ky_thi='+code,'Thi thử ('+k.thiThu+') →','action ghost'));
  if(k.docs)r.appendChild(H.link('/app/thu-vien-de.html?ky_thi='+code,'Thư viện đề PDF →','action ghost'));
  r.appendChild(H.link('/app/luyen-theo-khoi.html','Luyện theo khối →','action ghost'));
  if(k.grades.length){add(box,'p','muted','Luyện tập thông minh theo khối:');var ch=add(box,'div','chips');k.grades.forEach(function(g){ch.appendChild(H.link('/app/luyen-tap.html?khoi='+g,'Khối '+g))})}
  add(box,'p','banner-note',k.signedIn?'Số liệu tính theo quyền của tài khoản bạn đang đăng nhập'+(k.papers?' (bạn làm được '+k.papersOpen+'/'+k.papers+' đề tương tác)':'')+'.':'Số liệu là nội dung đã đăng. Một số chuyên đề, đề luyện và đề PDF cần đăng nhập hoặc gói phù hợp; quyền truy cập giữ nguyên như trong kho.');
  var c=p.contact||{},rr=add(box,'div','resource');ext(rr,c.sample_paper_url,'Đề mẫu chính thức ↗');ext(rr,c.terms_url,'Thuật ngữ Toán tiếng Anh ↗');
  var sp=add(side,'div','panel');add(sp,'h3','','Ôn luyện '+p.code);[['Chuyên đề',k.topics],['Đề luyện tương tác',k.papers],['Đề PDF',k.docs==null?'–':k.docs]].forEach(function(f){var el=add(sp,'div','fact');add(el,'label','',f[0]);add(el,'b','',String(f[1]))});sp.appendChild(H.link(k.topics?'/app/luyen-thi-olympic.html#'+code:'/app/thi-thu.html?loai=luyen_de&ky_thi='+code,'Bắt đầu ôn luyện →','action'));
 }).catch(function(){box.textContent='';add(box,'p','','Chưa tải được số liệu kho ôn luyện.')});
}

function render(p,year,seas,mode){
 document.title=p.name+(year?' – mùa '+year:'')+' | Toán Bác Long';
 root.className='';root.textContent='';
 var hero=add(root,'div','detail-header');add(hero,'span','eyebrow','Olympic Math • Hồ sơ kỳ thi');add(hero,'h1','',p.name+(p.abbr&&p.name.indexOf(p.abbr)<0?' ('+p.abbr+')':''));
 add(hero,'p','',H.txt(p.tagline||p.intro,'Hồ sơ chung của kỳ thi; thông tin từng năm nằm ở mục Mùa thi.'));
 var pills=add(hero,'div','pillrow');[p.grades?'Khối '+p.grades:null,p.country,p.verified_at?'Hồ sơ xác minh '+H.date(p.verified_at):null].filter(Boolean).forEach(function(x){add(pills,'span','pill',x)});
 var toc=add(root,'nav','toc');toc.setAttribute('aria-label','Mục lục');[['#mua-thi','Mùa thi'],['#tong-quan','Tổng quan'],['#cau-truc','Cấu trúc & quy chế'],['#kho-de','Kho đề'],['#faq','FAQ'],['#nguon','Nguồn chính thức'],['#lich-su','Lịch sử cập nhật']].forEach(function(t){toc.appendChild(H.link(t[0],t[1]))});
 var layout=add(root,'div','detail-layout'),main=add(layout,'div',''),side=add(layout,'aside','sidebar');
 seasonBlock(main,side,p,year,seas);
 var b=block(main,'01. Tổng quan','tong-quan');
 if(p.intro)add(b,'p','',p.intro);
 def(b,[['Đơn vị tổ chức',p.organizer],['Sáng lập / bảo trợ',p.international_founder],['Điều phối tại Việt Nam',p.vietnam_coordinator],['Quốc gia',p.country,H.has(p.country)],['Lịch sử & quy mô',p.history],['Mục tiêu',p.educational_goals]]);
 var r0=add(b,'div','resource');ext(r0,p.official_website,'Website chính thức ↗');
 var ss=p.standard_structure||{};
 b=block(main,'02. Đối tượng, cấu trúc đề & quy chế chung','cau-truc');
 def(b,[['Đối tượng',p.audience],['Khối lớp',p.grades],['Bảng / cấp độ',p.divisions],['Dạng đề',ss.exam_format],['Số câu',ss.question_count],['Thời gian',typeof ss.duration_minutes==='number'?ss.duration_minutes+' phút':ss.duration_minutes],['Ngôn ngữ',ss.language],['Cách tính điểm',ss.negative_marking],['Phạm vi kiến thức',ss.topics]]);
 add(b,'p','muted','Đây là cấu trúc chuẩn theo hồ sơ. Ban tổ chức có thể thay đổi từng năm; quy chế riêng của mỗi mùa (nếu có) nằm ở mục Mùa thi.');
 b=block(main,'03. Giải thưởng và quyền lợi');def(b,[['Giải thưởng & chứng nhận',p.awards],['Vòng tiếp theo',p.international_round],['Kết quả',p.result_analysis]]);
 bankBlock(main,side,p);
 b=block(main,'05. Câu hỏi thường gặp','faq');if(p.faq&&p.faq.length){p.faq.forEach(function(f){var dd=add(b,'details','faq');add(dd,'summary','',H.txt(f.q));add(dd,'p','',H.txt(f.a))})}else add(b,'p','','FAQ sẽ được bổ sung khi ban tổ chức công bố quy chế cụ thể.');
 b=block(main,'06. Nguồn chính thức và liên hệ','nguon');
 var TYPE={website:'Website BTC',thong_bao:'Trang thông báo',the_le:'Thể lệ / quy chế',dang_ky:'Trang đăng ký',tai_lieu:'Tài liệu',mang_xa_hoi:'Kênh mạng xã hội chính thức',khac:'Khác'};
 if(p.sources&&p.sources.length){var ul=add(b,'ul','src-list');p.sources.forEach(function(s){var li=add(ul,'li');var u=H.safeUrl(s.url);if(u){var a=add(li,'a','',s.label||u);a.href=u;a.target='_blank';a.rel='noopener noreferrer'}add(li,'div','muted',(TYPE[s.source_type]||'Nguồn')+(s.last_checked_at?' · kiểm tra gần nhất '+H.date(s.last_checked_at):'')+(s.last_changed_at?' · thay đổi gần nhất '+H.date(s.last_changed_at):''))})}else add(b,'p','','Nguồn chính thức đang được bổ sung.');
 var c=p.contact||{};def(b,[['Hotline / Zalo BTC',c.hotline,H.has(c.hotline)],['Email BTC',c.support_email,H.has(c.support_email)]]);var r1=add(b,'div','resource');ext(r1,c.community_url,'Cộng đồng ↗');
 add(b,'div','warning','Thông tin trên trang được tổng hợp để tham khảo. Quy chế, lệ phí và quyền lợi cuối cùng tuân theo công bố chính thức của ban tổ chức.');
 b=block(main,'07. Lịch sử cập nhật','lich-su');
 if(p.updates&&p.updates.length){var hl=add(b,'ul','hist-list');p.updates.slice(0,50).forEach(function(h){var li=add(hl,'li');add(li,'b','',H.date(h.published_at)+' · '+(FIELD[h.field]||h.field)+(h.season_year?' (mùa '+h.season_year+')':'')+': ');add(li,'span','',fmtVal(h.field,h.new_value)+(h.old_value!=null?' (trước: '+fmtVal(h.field,h.old_value)+')':''));var u=H.safeUrl(h.evidence_url||(h.new_value&&h.new_value.url));if(u){add(li,'span','',' · ');var a=add(li,'a','','nguồn');a.href=u;a.target='_blank';a.rel='noopener noreferrer'}})}
 else add(b,'p','muted',mode==='legacy'?'Lịch sử cập nhật sẽ hiện sau khi hoàn tất nâng cấp dữ liệu.':'Chưa có thay đổi nào được duyệt kể từ khi lập hồ sơ'+(p.verified_at?' (xác minh '+H.date(p.verified_at)+')':'')+'.');
}
function error(msg){root.className='empty';root.textContent='';add(root,'strong','',msg);add(root,'p','','Vui lòng quay lại danh sách kỳ thi.');root.appendChild(H.link('/ky-thi/','← Xem danh sách kỳ thi','action'))}
if(!id||!/^[-a-z0-9_]+$/.test(id)){error('Không tìm thấy mã kỳ thi');return}
H.loadAll().then(function(d){
 var p=null,yearFromSlug=null;
 d.profiles.some(function(x){var e=(x.editions||[]).filter(function(e){return e.slug===id})[0];if(e){p=x;yearFromSlug=e.season_year;return true}if(x.slug===id||String(x.code||'').toLowerCase()===id){p=x;return true}return false});
 if(!p){error('Kỳ thi chưa được công bố');return}
 var seas=H.seasons(p),year=namQ||yearFromSlug||seas.current;
 if(year&&seas.years.indexOf(year)<0){seas.years.push(year);seas.years.sort(function(a,b){return a-b})}
 if(d.mode!=='legacy'&&(id!==p.slug||!namQ)&&year){var u=new URLSearchParams(location.search);u.set('id',p.slug);u.set('nam',year);history.replaceState(null,'',location.pathname+'?'+u.toString()+location.hash)}
 render(p,year,seas,d.mode);
 if(location.hash){var t=document.getElementById(location.hash.slice(1));if(t)t.scrollIntoView()}
}).catch(function(){error('Không tải được thông tin kỳ thi')});
})();
else (function(){var s=document.createElement('script');s.src='./shared.js?v=20261215';s.onload=function(){var x=document.createElement('script');x.src='./detail.js?v=20261215';document.body.appendChild(x)};document.body.appendChild(s)})();
