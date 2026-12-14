/* CR-EXAM-01: Hồ sơ kỳ thi thường trực + Mùa thi theo năm.
 * Dữ liệu: competition_profiles (hồ sơ đã duyệt), olympic_competitions (mùa thi), competition_sources,
 * competition_update_reviews (lịch sử đã duyệt). Chỉ dùng khoá anon công khai; nếu người xem đã đăng nhập
 * trên toanbaclong.com thì dùng phiên của họ để số liệu kho đề đúng theo quyền.
 * Nếu bảng mới chưa có (chưa chạy migration) thì tự quay về cách cũ: mỗi bản ghi olympic_competitions là một kỳ thi. */
(function(){
'use strict';
var SB='https://vmttxgndosucjpysdrzg.supabase.co',
    ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZtdHR4Z25kb3N1Y2pweXNkcnpnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkzMTE5NjcsImV4cCI6MjEwNDg4Nzk2N30.q79YcNPMQhhtOhp3ei1kWV03_TdORAx1PnJi3BgYXlU';
var base='/ky-thi/';
function hasDemo(){return new URLSearchParams(location.search).get('demo')==='1'}
function isLive(e){return !!e&&e.published===true&&e.verified===true&&e.hidden!==true&&typeof e.slug==='string'&&/^[-a-z0-9]+$/.test(e.slug)&&!!e.name}
function safeUrl(u){if(typeof u!=='string'||!u.trim())return null;try{var x=new URL(u,location.origin);return ['https:','http:'].includes(x.protocol)?x.href:null}catch(e){return null}}
function txt(x,fallback){if(x===0)return '0';if(x===false)return 'Không';if(typeof x==='number')return String(x);return typeof x==='string'&&x.trim()?x.trim():(fallback||'Đang cập nhật từ ban tổ chức')}
function has(x){return x===0||(typeof x==='number'&&isFinite(x))||(typeof x==='string'&&!!x.trim())||(Array.isArray(x)&&x.length>0)}
function isoDay(x){return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}/.test(x)?x.slice(0,10):null}
function date(x,fallback){var d=isoDay(x);if(!d)return fallback||'Đang cập nhật';var a=d.split('-');return a[2]+'/'+a[1]+'/'+a[0]}
function money(v){return typeof v==='number'&&isFinite(v)?v.toLocaleString('vi-VN')+'đ':null}
function node(tag,cls,content){var n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n}
function link(href,label,klass){var a=node('a',klass,label);a.href=href;return a}
/* Hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD */
function today(){var d=new Date(Date.now()+7*3600e3);return d.toISOString().slice(0,10)}

/* Phiên đăng nhập của Supabase (nếu có) để đếm kho đề đúng quyền người xem. */
function userToken(){try{var k=Object.keys(localStorage).find(function(x){return x==='sb-vmttxgndosucjpysdrzg-auth-token'});if(!k)return null;var s=JSON.parse(localStorage.getItem(k));var t=s&&(s.access_token||(s.currentSession&&s.currentSession.access_token));var exp=s&&(s.expires_at||(s.currentSession&&s.currentSession.expires_at));if(!t||(exp&&exp*1000<Date.now()+30e3))return null;return t}catch(e){return null}}
var TOKEN=userToken();
function headers(auth){return {'apikey':ANON,'Authorization':'Bearer '+(auth&&TOKEN?TOKEN:ANON),'Content-Type':'application/json'}}
function fail(r){var e=Error('HTTP '+r.status);e.status=r.status;throw e}
function get(path,auth){return fetch(SB+'/rest/v1/'+path,{cache:'no-store',headers:headers(auth)}).then(function(r){if(!r.ok)fail(r);return r.json()})}
function rpc(name,args,auth){return fetch(SB+'/rest/v1/rpc/'+name,{method:'POST',cache:'no-store',headers:headers(auth),body:JSON.stringify(args||{})}).then(function(r){if(!r.ok)fail(r);return r.json()})}
/* Gọi với phiên người dùng; phiên hỏng thì thử lại như khách. */
function getU(path){return get(path,true).catch(function(e){if(TOKEN&&(e.status===401||e.status===403)){TOKEN=null;return get(path,false)}throw e})}
function rpcU(n,a){return rpc(n,a,true).catch(function(e){if(TOKEN&&(e.status===401||e.status===403)){TOKEN=null;return rpc(n,a,false)}throw e})}

function flatEdition(r){var e=Object.assign({},r.data||{},r,{data:undefined});if(!e.season_year){var y=isoDay(e.exam_date)?e.exam_date.slice(0,4):(String(e.slug||'').match(/(20\d\d)/)||[])[1];e.season_year=y?Number(y):null}return e}
/* Trạng thái mùa thi chỉ dựa trên dữ liệu của chính mùa đó. */
function editionState(e){var t=today();
 if(!e)return {k:'chua_cong_bo',label:'Chưa có thông báo chính thức'};
 if(e.edition_status==='huy')return {k:'huy',label:'Đã huỷ theo thông báo BTC'};
 if(e.edition_status==='tam_hoan')return {k:'tam_hoan',label:'Tạm hoãn theo thông báo BTC'};
 var ex=isoDay(e.exam_date),rd=isoDay(e.registration_deadline);
 if(e.edition_status==='da_dien_ra'||(ex&&ex<t))return {k:'da_dien_ra',label:'Đã diễn ra'};
 if(rd&&rd>=t)return {k:'mo_dang_ky',label:'Sắp diễn ra · còn hạn đăng ký'};
 if(ex)return {k:'sap_dien_ra',label:'Sắp diễn ra'};
 return {k:'chua_co_lich',label:'Chưa có lịch thi chính thức'};
}
function gradeRange(s){var t=String(s||''),m=t.match(/(\d{1,2})\s*[–-]\s*(\d{1,2})/);if(m)return [Number(m[1]),Number(m[2])];var all=(t.match(/\d{1,2}/g)||[]).map(Number);return all.length?[Math.min.apply(null,all),Math.max.apply(null,all)]:null}

function legacyProfiles(eds){return eds.map(function(e){return {legacy:true,id:e.id,code:String(e.abbr||e.slug.split('-')[0]).toUpperCase(),slug:e.slug,exam_id:null,name:e.name,abbr:e.abbr,tagline:e.tagline,history:e.history,organizer:e.organizer,international_founder:e.international_founder,vietnam_coordinator:e.vietnam_coordinator,educational_goals:e.educational_goals,audience:e.eligibility,grades:e.grades,divisions:e.divisions,standard_structure:{exam_format:e.exam_format,question_count:e.question_count,duration_minutes:e.duration_minutes,language:e.language,negative_marking:e.negative_marking,topics:e.topics},awards:e.awards,international_round:e.international_round,result_analysis:e.result_analysis,faq:Array.isArray(e.faq)?e.faq:[],contact:{hotline:e.hotline,support_email:e.support_email,community_url:e.community_url,terms_url:e.terms_url,sample_paper_url:e.sample_paper_url},verified_at:e.verified_at,source_url:e.source_url,official_website:e.source_url,editions:[e],sources:e.source_url?[{url:e.source_url,label:'Nguồn thông tin chính thức',source_type:'website',last_checked_at:null}]:[],updates:[]}})}

/* Tải toàn bộ dữ liệu trang kỳ thi. */
function loadAll(){
 var edP=get('olympic_competitions?select=*&order=exam_date.asc.nullslast&limit=500').then(function(rows){return rows.map(flatEdition).filter(isLive)});
 var pfP=get('competition_profiles?select=*&status=eq.da_duyet&order=thu_tu.asc&limit=200').catch(function(e){if(e.status===404||e.status===400)return null;throw e});
 return Promise.all([edP,pfP]).then(function(r){
  var eds=r[0],pfs=r[1];
  if(!pfs){return {mode:'legacy',profiles:legacyProfiles(eds)}}
  var ids=pfs.map(function(p){return p.id});
  var q=ids.length?'in.('+ids.join(',')+')':'is.null';
  return Promise.all([
   get('competition_sources?select=id,profile_id,url,label,source_type,reliability,is_official,last_checked_at,last_changed_at,note&profile_id='+q+'&order=created_at.asc').catch(function(){return []}),
   get('competition_update_reviews?select=id,profile_id,edition_id,season_year,field,old_value,new_value,evidence_url,verified_on,published_at&profile_id='+q+'&status=eq.da_duyet&order=published_at.desc&limit=300').catch(function(){return []})
  ]).then(function(x){
   var src=x[0],hist=x[1];
   var profiles=pfs.map(function(p){p.editions=eds.filter(function(e){return e.profile_id===p.id}).sort(function(a,b){return (a.season_year||0)-(b.season_year||0)||String(a.exam_date||'').localeCompare(String(b.exam_date||''))});p.sources=src.filter(function(s){return s.profile_id===p.id});p.updates=hist.filter(function(h){return h.profile_id===p.id});p.standard_structure=p.standard_structure||{};p.contact=p.contact||{};p.faq=Array.isArray(p.faq)?p.faq:[];return p});
   return {mode:'v2',profiles:profiles,editions:eds};
  });
 });
}

/* Mùa thi để hiện mặc định + danh sách năm có thể chuyển. Không bao giờ lấy dữ liệu năm trước cho năm sau. */
function seasons(p){var t=today(),y0=Number(t.slice(0,4)),years={};(p.editions||[]).forEach(function(e){if(e.season_year)years[e.season_year]=true});
 var up=(p.editions||[]).filter(function(e){var s=editionState(e).k;return s==='mo_dang_ky'||s==='sap_dien_ra'||(s==='chua_co_lich'&&(e.season_year||0)>=y0)});
 var current=null,placeholder=null;
 if(up.length){current=up.sort(function(a,b){return String(a.exam_date||'9999').localeCompare(String(b.exam_date||'9999'))})[0].season_year}
 else{var ys=Object.keys(years).map(Number).sort(function(a,b){return a-b}),last=ys[ys.length-1];placeholder=Math.max(y0,last?last+1:0);years[placeholder]=true;current=placeholder}
 return {years:Object.keys(years).map(Number).sort(function(a,b){return a-b}),current:current,placeholder:placeholder};
}

/* Kho đề theo kỳ thi (exams.id): đếm theo quyền của người xem. */
var bankCache=null;
function loadBank(){if(bankCache)return bankCache;
 bankCache=Promise.all([
  getU('exams?select=id,ma,ten,loai&order=thu_tu.asc').catch(function(){return []}),
  getU('exam_levels?select=id,exam_id,ten,khoi_tu,khoi_den,trang_thai&order=thu_tu.asc').catch(function(){return []}),
  getU('topics?select=id,level_id,trang_thai&trang_thai=eq.da_dang&limit=5000').catch(function(){return []}),
  rpcU('list_papers',{}).catch(function(){return []})
 ]).then(function(r){return {exams:r[0]||[],levels:(r[1]||[]).filter(function(l){return !l.trang_thai||l.trang_thai==='da_dang'}),topics:r[2]||[],papers:(r[3]||[]).filter(function(p){return !p.trang_thai||p.trang_thai==='da_dang'}),docs:{}}});
 return bankCache}
function docCount(b,examId){if(b.docs[examId]!==undefined)return Promise.resolve(b.docs[examId]);return rpcU('list_exam_documents',{p_exam:examId,p_level:null,p_round:null,p_year:null,p_category:null,p_q:null,p_limit:1,p_offset:0}).then(function(rows){var n=rows&&rows.length?(Number(rows[0].total_count)||rows.length):0;b.docs[examId]=n;return n}).catch(function(){b.docs[examId]=null;return null})}
function bankFor(p){return loadBank().then(function(b){
 var ex=b.exams.find(function(x){return p.exam_id?x.id===p.exam_id:String(x.ma||'').toUpperCase()===String(p.code||'').toUpperCase()});
 if(!ex)return null;
 var lv=b.levels.filter(function(l){return l.exam_id===ex.id}),lvIds={};lv.forEach(function(l){lvIds[l.id]=true});
 var tp=b.topics.filter(function(t){return lvIds[t.level_id]});
 var pp=b.papers.filter(function(x){return x.exam_id===ex.id});
 var grades={};lv.forEach(function(l){if(l.khoi_tu!=null&&l.khoi_den!=null)for(var k=l.khoi_tu;k<=l.khoi_den;k++)grades[k]=true});
 return docCount(b,ex.id).then(function(nd){return {exam:ex,levels:lv,topics:tp.length,papers:pp.length,papersOpen:pp.filter(function(x){return x.can_take}).length,luyenDe:pp.filter(function(x){return x.loai==='luyen_de'}).length,thiThu:pp.filter(function(x){return x.loai==='thi_thu'}).length,docs:nd,grades:Object.keys(grades).map(Number).sort(function(a,b){return a-b}),signedIn:!!TOKEN}})
})}

window.OlympicHub={hasDemo:hasDemo,isLive:isLive,safeUrl:safeUrl,txt:txt,has:has,date:date,money:money,node:node,link:link,load:function(){return loadAll().then(function(d){return d.profiles})},loadAll:loadAll,seasons:seasons,editionState:editionState,gradeRange:gradeRange,bankFor:bankFor,today:today,base:base,flatEdition:flatEdition}
})();
