(function(){'use strict';
// CR-PR-01: one selector for topic practice and existing paper engine.
// CR-PR-01.1: more question sources (topic + paper items, MC + numeric) and one practice screen.
// If the v21 RPCs (luyen_*) are not installed yet, the page falls back to the CR-PR-01 behaviour.
const SUPABASE_URL='https://vmttxgndosucjpysdrzg.supabase.co';
const SUPABASE_ANON_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZtdHR4Z25kb3N1Y2pweXNkcnpnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkzMTE5NjcsImV4cCI6MjEwNDg4Nzk2N30.q79YcNPMQhhtOhp3ei1kWV03_TdORAx1PnJi3BgYXlU';
const $=id=>document.getElementById(id);
let sb,exams=[],levels=[],topics=[],papers=[],availabilitySeq=0,V2=false,C=null,user=null,kids=[],kid=null,docs=[],ovSeq=0;
const params=new URLSearchParams(location.search);
const ALL='*';
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function fill(id,rows,label,firstValue){const el=$(id);el.replaceChildren(new Option(label,firstValue||''));rows.forEach(x=>el.add(new Option(x.label||x.ten,x.id)));el.disabled=!rows.length&&!firstValue;}
function levelInGrade(lv){const g=Number($('grade').value);return !g||(lv.khoi_tu!==null&&lv.khoi_den!==null&&g>=lv.khoi_tu&&g<=lv.khoi_den);}
// CR-PR-01.2: Kỳ thi và Chương trình (Toán tư duy) tách nhóm; chương trình không tính là kỳ thi.
function fillExam(rows,label,firstValue){const el=$('exam');el.replaceChildren(new Option(label,firstValue||''));
 [['ky_thi','Kỳ thi'],['chuong_trinh','Chương trình (không phải kỳ thi)']].forEach(([k,t])=>{const rs=rows.filter(e=>(e.loai==='chuong_trinh')===(k==='chuong_trinh'));if(!rs.length)return;const g=document.createElement('optgroup');g.label=t;rs.forEach(x=>g.appendChild(new Option(x.ten,x.id)));el.appendChild(g);});
 el.disabled=!rows.length&&!firstValue;}
function src(){return $('source').value;}
function lc(id){return (C&&C.levels[id])||{chuyen_de:0,bo_de:0,trung:0};}
function tc(id){return (C&&C.topics[id])||{n:0,tn:0};}
function pc(id){return (C&&C.papers[id])||{n:0,tn:0};}
function levelTotal(id){const x=lc(id),s=src();return s==='topic'?x.chuyen_de:s==='paper'?x.bo_de:x.chuyen_de+x.bo_de-x.trung;}
function n(v){return Number(v||0).toLocaleString('vi-VN');}

/* ---------------- Danh mục ---------------- */
let extraLevel=null; // cấp độ chưa gắn khối được chọn từ bảng tổng quan (không gán khối cho nó)
function eligibleLevels(){const s=src();return levels.filter(l=>{if(!levelInGrade(l)&&l.id!==extraLevel)return false;
 if(!V2)return s==='topic'?topics.some(t=>t.level_id===l.id):papers.some(p=>p.level_id===l.id);
 if(s==='topic')return topics.some(t=>t.level_id===l.id);
 return levelTotal(l.id)>0;});}
function updateExam(keep){const ll=eligibleLevels(),ex=exams.filter(e=>ll.some(l=>l.exam_id===e.id));
 if(V2){fillExam(ex,ex.length?'Tất cả kỳ thi':'Chưa có kỳ thi phù hợp',ex.length?ALL:'');if(!ex.length)$('exam').disabled=true;}else fill('exam',ex,'Chọn kỳ thi');
 if(keep&&ex.some(e=>e.id===keep))$('exam').value=keep;updateLevel();}
function updateLevel(keep){const ex=$('exam').value,all=ex===ALL;$('level-wrap').hidden=all;
 const ll=all?[]:eligibleLevels().filter(l=>l.exam_id===ex).map(l=>({id:l.id,ten:l.ten,label:V2?l.ten+(l.khoi_tu==null?' (chưa gắn khối)':'')+' · '+(src()==='topic'&&!levelTotal(l.id)?'chỉ lý thuyết':n(levelTotal(l.id))+' câu'):l.ten}));
 fill('level',ll,'Chọn cấp độ');if(keep&&ll.some(l=>l.id===keep))$('level').value=keep;else if(ll.length===1)$('level').value=ll[0].id;updateSelection();}
function updateSelection(){const s=src(),lv=$('level').value,all=$('exam').value===ALL,isPaper=s==='paper';
 $('topic-wrap').hidden=isPaper||all||(V2&&s!=='topic');$('paper-wrap').hidden=!isPaper||all;
 $('count-wrap').hidden=!V2&&isPaper;$('muc-wrap').hidden=isPaper||(V2&&s!=='topic');$('loai-wrap').hidden=!V2;
 const ts=s==='topic'?topics.filter(x=>x.level_id===lv).map(t=>({id:t.id,ten:t.ten,label:V2?t.ten+' · '+(tc(t.id).n?n(tc(t.id).n)+' câu':'chưa có bài luyện'):t.ten})):[];
 const ps=isPaper?papers.filter(x=>x.level_id===lv&&(!V2||pc(x.id).n>0)).map(p=>({id:p.id,ten:p.ten,label:V2?p.ten+' · '+n(pc(p.id).n)+' câu':p.ten})):[];
 if(V2){fill('topic',ts,'Tổng hợp tất cả chuyên đề',ts.length?ALL:'');fill('paper',ps,'Tất cả bộ đề',ps.length?ALL:'');}
 else{fill('topic',ts,'Chọn chuyên đề');fill('paper',ps,'Chọn bộ đề');}
 $('start').disabled=true;$('extra').innerHTML='';
 if(V2){checkReady();return;}
 $('status').textContent=lv?'Chọn '+(isPaper?'bộ đề':'chuyên đề')+' để tiếp tục.':'Chọn kỳ thi và cấp độ.';}

/* Bộ tham số cho luyen_list theo lựa chọn hiện tại (mảng: mỗi bảng đề một lần gọi). */
function selection(){const s=src(),ex=$('exam').value,lv=$('level').value;if(!ex)return null;
 const base={p_nguon:s==='topic'?'chuyen_de':s==='paper'?'bo_de':'tat_ca',p_loai:$('loai').value||null,p_muc:null,p_topic:null,p_paper:null};
 if(s==='topic'&&$('muc').value!=='all')base.p_muc=$('muc').value;
 if(ex===ALL){if(!$('grade').value)return null;const ll=eligibleLevels();return ll.length?ll.map(l=>Object.assign({p_level:l.id},base)):null;}
 if(!lv)return null;const one=Object.assign({p_level:lv},base);
 if(s==='topic'&&$('topic').value&&$('topic').value!==ALL)one.p_topic=$('topic').value;
 if(s==='paper'&&$('paper').value&&$('paper').value!==ALL)one.p_paper=$('paper').value;
 return [one];}
async function listFor(sel,limit,shuffle){const rs=await Promise.all(sel.map(a=>sb.rpc('luyen_list',Object.assign({},a,{p_limit:limit,p_tron:shuffle}))));
 const bad=rs.find(r=>r.error);if(bad)throw bad.error;let total=0,items=[];rs.forEach(r=>{total+=Number(r.data.total||0);items=items.concat(r.data.items||[]);});return {total,items};}

async function checkReady(){const seq=++availabilitySeq;$('start').disabled=true;$('extra').innerHTML='';
 if(!V2)return legacyCheckReady(seq);
 const sel=selection(),s=src();
 if(!sel&&$('grade').value&&$('exam').options.length<=1){$('status').textContent='Lớp '+$('grade').value+' chưa có câu luyện tương tác. Xem học liệu và đề PDF trong bảng nguồn luyện bên dưới.';return;}
 if(!sel){$('status').textContent=$('exam').value===ALL?'Chọn khối lớp (hoặc một kỳ thi cụ thể) để tiếp tục.':$('exam').value?'Chọn cấp độ để tiếp tục.':'Chọn khối lớp và kỳ thi.';return;}
 const topicId=s==='topic'&&$('topic').value!==ALL?$('topic').value:'',paperId=s==='paper'&&$('paper').value!==ALL?$('paper').value:'';
 const extra=[];if(topicId)extra.push('<a class="btn ghost" href="chuyen-de.html#'+encodeURIComponent(topicId)+'">Xem lý thuyết chuyên đề</a>');
 if(paperId){const p=papers.find(x=>x.id===paperId),e=exams.find(x=>x.id===$('exam').value);const q=new URLSearchParams({loai:(p&&p.loai)||'luyen_de',de:paperId});if(e)q.set('ky_thi',e.ma||e.id);extra.push('<a class="btn ghost" href="thi-thu.html?'+esc(q.toString())+'">Làm cả đề (tính giờ, chấm điểm)</a>');}
 $('extra').innerHTML=extra.join(' ');
 if(topicId&&!tc(topicId).n){$('status').innerHTML='<b>Chuyên đề chưa có bài luyện tương tác.</b> Con vẫn có thể đọc lý thuyết và tài liệu của chuyên đề (theo quyền tài khoản).';return;}
 $('status').textContent='Đang kiểm tra số câu con luyện được…';
 try{const r=await listFor(sel,1,false);if(seq!==availabilitySeq)return;
  const kho=$('exam').value===ALL?sel.reduce((a,x)=>a+levelTotal(x.p_level),0):topicId?tc(topicId).n:paperId?pc(paperId).n:levelTotal(sel[0].p_level);
  if(r.total>0){$('start').disabled=false;$('status').textContent='Con luyện được '+n(r.total)+' câu'+($('loai').value?' ('+$('loai').selectedOptions[0].text+')':'')+(kho>r.total&&!$('loai').value?' trong '+n(kho)+' câu của kho':'')+'. Mỗi lượt lấy ngẫu nhiên '+$('count').value+' câu.';}
  else if(kho>0){$('status').innerHTML='Kho có '+n(kho)+' câu nhưng tài khoản hiện tại chưa mở được'+($('loai').value?' (hoặc không có câu dạng này)':'')+'. '+(user?'Các câu này thuộc gói trả phí.':'Hãy <a href="thi-thu.html?loai=luyen_de">đăng nhập</a> (miễn phí) để luyện.');}
  else $('status').textContent='Chưa có câu phù hợp với lựa chọn này.';
 }catch(e){if(seq!==availabilitySeq)return;$('status').textContent='Không kiểm tra được số câu theo quyền hiện tại. Vui lòng thử lại.';}}

/* -------- Chế độ cũ (chưa chạy SQL v21) -------- */
async function legacyCheckReady(seq){const isPaper=src()==='paper';const id=$(isPaper?'paper':'topic').value;if(!id)return;
 if(isPaper){$('status').textContent='Đề đã đăng. Bấm Bắt đầu để tới trang Luyện đề; hệ thống kiểm tra quyền truy cập trước khi làm.';$('start').disabled=false;return;}
 $('status').textContent='Đang kiểm tra số bài tập của chuyên đề…';
 try{const r=await sb.from('problems').select('id',{count:'exact',head:true}).eq('topic_id',id).eq('trang_thai','da_dang').eq('loai','tu_luan');if(seq!==availabilitySeq)return;if(r.error)throw r.error;
 const c=r.count||0;$('start').disabled=c===0;$('status').textContent=c?'Có '+c+' bài tự luận đã đăng. Con có thể tự làm, xem gợi ý và kiểm tra đáp án.':'Chuyên đề chưa có bài luyện tương tác. Hãy chọn chuyên đề khác hoặc chuyển sang Theo bộ đề.';
 }catch(e){if(seq!==availabilitySeq)return;$('status').textContent='Không kiểm tra được số câu theo quyền hiện tại. Vui lòng thử lại.';}}
function legacyStart(){if(src()==='paper'){const paper=papers.find(p=>p.id===$('paper').value);const e=exams.find(x=>x.id===$('exam').value);
 const q=new URLSearchParams({loai:paper.loai||'luyen_de',de:paper.id});if(e)q.set('ky_thi',e.ma||e.id);location.href='thi-thu.html?'+q.toString();return;}
 const q=new URLSearchParams({mode:'practice',count:$('count').value,muc:$('muc').value});location.href='chuyen-de.html?'+q.toString()+'#'+encodeURIComponent($('topic').value);}

/* ---------- CR-PR-01.2: Tổng quan nguồn luyện theo khối ---------- */
// Khối lớp: 1–5 luôn có; khối cao hơn chỉ hiện khi có dữ liệu (chuyên đề, bộ đề hoặc PDF) ở cấp độ ghi khối đó.
function buildGrades(){const sel=$('grade'),keep=sel.value||params.get('khoi')||'';let max=5;
 const has=l=>topics.some(t=>t.level_id===l.id)||papers.some(p=>p.level_id===l.id)||docs.some(d=>d.level_id===l.id);
 levels.forEach(l=>{if(l.khoi_den!=null&&l.khoi_den>max&&has(l))max=Math.min(12,l.khoi_den);});
 sel.replaceChildren(new Option('Tất cả khối lớp',''));for(let g=1;g<=max;g++)sel.add(new Option('Lớp '+g,String(g)));
 if([...sel.options].some(o=>o.value===keep))sel.value=keep;}
async function loadDocs(){const K='tbl_exam_docs_v1';
 try{const s=JSON.parse(sessionStorage.getItem(K)||'null');if(s&&s.t>Date.now()-600000&&Array.isArray(s.d))return s.d;}catch(x){}
 let out=[],total=null;
 for(let off=0;off<2000;off+=50){const r=await sb.rpc('list_exam_documents',{p_exam:null,p_level:null,p_round:null,p_year:null,p_category:null,p_q:null,p_limit:50,p_offset:off});
  if(r.error)return out;const d=r.data||[];out=out.concat(d.map(x=>({exam_id:x.exam_id,level_id:x.level_id,khoi_tu:x.khoi_tu,khoi_den:x.khoi_den})));
  if(d.length&&d[0].total_count!=null)total=Number(d[0].total_count);if(d.length<50||(total!==null&&out.length>=total))break;}
 try{sessionStorage.setItem(K,JSON.stringify({t:Date.now(),d:out}));}catch(x){}return out;}
function levelAll(id){const x=lc(id);return x.chuyen_de+x.bo_de-x.trung;}
const avCache={};
async function accessible(levelId){if(avCache[levelId]!==undefined)return avCache[levelId];
 const r=await sb.rpc('luyen_list',{p_level:levelId,p_nguon:'tat_ca',p_limit:1,p_tron:false});avCache[levelId]=r.error?null:Number(r.data.total||0);return avCache[levelId];}
function ovStats(e,lvs,g){const ids=new Set(lvs.map(l=>l.id));
 const tq=topics.filter(t=>ids.has(t.level_id)),tqN=tq.filter(t=>tc(t.id).n>0).length;
 const pp=papers.filter(p=>ids.has(p.level_id)&&pc(p.id).n>0).length;
 const pdf=docs.filter(d=>d.exam_id===e.id&&(g?(d.khoi_tu!=null&&d.khoi_tu<=g&&g<=d.khoi_den):ids.has(d.level_id))).length;
 const kho=lvs.reduce((a,l)=>a+levelAll(l.id),0);
 const st=kho>0?'co':(tq.length||pdf)?'hoc_lieu':'trong';
 return {tqN,tqAll:tq.length,pp,pdf,kho,st,lvs};}
const ST_LABEL={co:'Có bài luyện',hoc_lieu:'Chỉ có học liệu',trong:'Chưa có dữ liệu'};
async function renderOverview(){const box=$('ov');if(!box||!V2)return;const seq=++ovSeq,g=Number($('grade').value)||0;
 if(!g){box.innerHTML='<p class="note">Chọn khối lớp để xem tổng quan nguồn luyện của từng kỳ thi.</p>';return;}
 const lvG=levels.filter(l=>l.khoi_tu!=null&&l.khoi_den!=null&&g>=l.khoi_tu&&g<=l.khoi_den);
 const rows=[];
 exams.forEach(e=>{const lvs=lvG.filter(l=>l.exam_id===e.id);const s=ovStats(e,lvs,g);if(!lvs.length&&!s.pdf)return;rows.push({e,s,grp:e.loai==='chuong_trinh'?'ct':'kt'});});
 const ung=levels.filter(l=>l.khoi_tu==null||l.khoi_den==null).map(l=>{const e=exams.find(x=>x.id===l.exam_id)||{id:l.exam_id,ten:'?'};return {e,s:ovStats(e,[l],0),lv:l,grp:'ng'};}).filter(r=>r.s.kho||r.s.tqAll||r.s.pdf);
 const all=rows.concat(ung);
 const order={co:0,hoc_lieu:1,trong:2};rows.sort((a,b)=>order[a.s.st]-order[b.s.st]);
 const tr=(r,i)=>{const s=r.s,name=esc(r.e.ten)+(r.lv?' – '+esc(r.lv.ten):'');
  const act=s.kho>0?'<button type="button" class="btn ghost sm" data-ov="'+i+'">Luyện</button>':(s.pdf?'<a class="btn ghost sm" href="thu-vien-de.html">Xem đề PDF</a>':(s.tqAll?'<a class="btn ghost sm" href="luyen-thi-olympic.html">Xem chuyên đề</a>':''));
  return '<tr><td><b>'+name+'</b>'+(s.st==='hoc_lieu'?'<div class="note">'+(s.tqAll?'Có '+s.tqAll+' chuyên đề lý thuyết/tài liệu, chưa có bài luyện tương tác.':'Chỉ có đề PDF trong Thư viện đề, chưa nhập thành bài tương tác.')+'</div>':'')+'</td><td>'+n(s.tqN)+(s.tqAll>s.tqN?' <span class="note">/ '+n(s.tqAll)+'</span>':'')+'</td><td data-acc="'+i+'">'+(s.kho?'…':'0')+(s.kho?' <span class="note">/ '+n(s.kho)+'</span>':'')+'</td><td>'+n(s.pp)+'</td><td>'+n(s.pdf)+'</td><td><span class="st st-'+s.st+'">'+ST_LABEL[s.st]+'</span></td><td>'+act+'</td></tr>';};
 const head='<tr><th>Nguồn</th><th>Chuyên đề có câu luyện</th><th>Câu con mở được / kho</th><th>Bộ đề luyện</th><th>PDF đề thi</th><th>Trạng thái</th><th></th></tr>';
 const sec=(title,list,note)=>list.length?'<tr class="grp"><td colspan="7">'+title+(note?' <span class="note">'+note+'</span>':'')+'</td></tr>'+list.map(r=>tr(r,all.indexOf(r))).join(''):'';
 box.innerHTML='<h3>Nguồn luyện của Lớp '+g+'</h3><div class="ovwrap"><table class="ov">'+head+
  sec('Kỳ thi',rows.filter(r=>r.grp==='kt'))+sec('Chương trình Toán tư duy',rows.filter(r=>r.grp==='ct'),'(không phải kỳ thi)')+
  sec('Cấp độ chưa gắn khối',ung,'(chưa xác định lớp – không tự gán; hiện ở mọi khối)')+'</table></div>'+
  '<p class="note">“Câu con mở được” tính theo tài khoản đang dùng (khách chỉ mở bài làm thử; câu bộ đề cần đăng nhập; chuyên đề trả phí cần gói). “Kho” là tổng câu đã đăng, có đáp số, đã bỏ câu trùng giữa chuyên đề và bộ đề. PDF chỉ để xem/tải, không tự chuyển thành bài tương tác.</p>';
 box._rows=all;
 for(let i=0;i<all.length;i++){const r=all[i];if(!r.s.kho)continue;const vals=await Promise.all(r.s.lvs.filter(l=>levelAll(l.id)>0).map(l=>accessible(l.id)));if(seq!==ovSeq)return;
  const cell=box.querySelector('[data-acc="'+i+'"]');if(cell)cell.innerHTML=(vals.some(v=>v===null)?'?':n(vals.reduce((a,v)=>a+(v||0),0)))+' <span class="note">/ '+n(r.s.kho)+'</span>';}}
function pickOverview(i){const r=($('ov')._rows||[])[i];if(!r)return;
 extraLevel=r.grp==='ng'&&r.lv?r.lv.id:null;
 $('source').value='tat_ca';updateExam(r.e.id);
 if(r.lv){updateLevel(r.lv.id);}
 $('tuy-chon').scrollIntoView({behavior:'smooth',block:'start'});}

function preselect(){let g=params.get('khoi')||'';if(/^([1-9]|1[0-2])$/.test(g)&&[...$('grade').options].some(o=>o.value===g))$('grade').value=g;else g='';const s=params.get('nguon');
 if(s==='paper'||s==='topic'||(V2&&s==='tat_ca'))$('source').value=s;
 // Legacy ?cap=... links are retained for old shared URLs.
 const cap=(params.get('cap')||'').normalize('NFC').trim().toLowerCase();
 if(!V2&&$('grade').value&&src()==='topic'&&!eligibleLevels().length&&levels.some(l=>levelInGrade(l)&&papers.some(p=>p.level_id===l.id)))$('source').value='paper';
 const lv=cap?levels.find(l=>String(l.ten||'').normalize('NFC').trim().toLowerCase()===cap&&eligibleLevels().some(x=>x.id===l.id)):null;
 updateExam(lv?lv.exam_id:'');if(lv&&$('exam').value===lv.exam_id)updateLevel(lv.id);}

async function loadKids(){user=null;kids=[];kid=null;try{const s=await sb.auth.getSession();user=s.data&&s.data.session?s.data.session.user:null;}catch(e){user=null;}
 const w=$('kid-wrap');if(!user){w.hidden=true;return;}
 const r=await sb.from('students').select('id,ten').eq('user_id',user.id).order('created_at',{ascending:true});kids=r.error?[]:(r.data||[]);
 let saved='';try{saved=localStorage.getItem('tbl_kid:'+user.id)||'';}catch(e){}
 kid=kids.some(k=>k.id===saved)?saved:(kids.length===1?kids[0].id:null);
 if(kids.length<2){w.hidden=true;return;}
 w.hidden=false;fill('kid',kids,'— chọn bé —');$('kid').value=kid||'';}

// Số câu của kho giống nhau với mọi người: lưu tạm 10 phút trong phiên. Lỗi tạm thời thì thử lại 1 lần;
// chỉ quay về chế độ CR-PR-01 khi máy chủ chưa có hàm luyen_counts (chưa chạy SQL v21).
async function loadCounts(){const K='tbl_luyen_counts_v1';
 try{const s=JSON.parse(sessionStorage.getItem(K)||'null');if(s&&s.t>Date.now()-600000&&s.d&&s.d.levels)return {data:s.d};}catch(x){}
 let r;for(let i=0;i<2;i++){r=await sb.rpc('luyen_counts');if(!r.error)break;
  const m=(r.error.code||'')+' '+(r.error.message||'');if(/PGRST202|42883|Could not find the function/i.test(m))return {error:r.error,missing:true};}
 if(!r.error){try{sessionStorage.setItem(K,JSON.stringify({t:Date.now(),d:r.data}));}catch(x){}}
 return r;}
async function load(){availabilitySeq++;$('retry').hidden=true;$('start').disabled=true;$('status').textContent='Đang tải kho câu hỏi…';try{
 if(!window.supabase)throw Error('SDK chưa tải');sb=sb||window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
 const [e,l,t,p,c]=await Promise.all([
 sb.from('exams').select('id,ma,ten,loai').order('thu_tu'),
 sb.from('exam_levels').select('id,exam_id,ten,khoi_tu,khoi_den').eq('trang_thai','da_dang').order('thu_tu'),
 sb.from('topics').select('id,level_id,ten').eq('trang_thai','da_dang').order('thu_tu'),
 sb.from('papers').select('id,level_id,ten,loai').eq('trang_thai','da_dang').order('thu_tu'),
 loadCounts()]);
 if([e,l,t,p].some(x=>x.error))throw Error('Không tải được danh mục');
 exams=e.data||[];levels=l.data||[];topics=t.data||[];papers=p.data||[];
 if(c.error&&!c.missing)throw Error('Không tải được số câu');
 V2=!c.error&&c.data&&c.data.levels;C=V2?c.data:null;
 if(V2){papers=papers.filter(x=>x.loai==='luyen_de');}
 else{const o=$('source').querySelector('option[value="tat_ca"]');if(o)o.remove();}
 document.body.classList.toggle('v2',!!V2);
 if(V2){docs=await loadDocs();buildGrades();}
 await loadKids();
 preselect();renderOverview();if(!eligibleLevels().length)$('status').textContent='Không có dữ liệu đã đăng phù hợp với lựa chọn này.';
 if(V2&&location.hash==='#luyen')location.hash='#tuy-chon';
 }catch(err){$('status').textContent='Không tải được danh mục. Hãy kiểm tra mạng và thử lại.';$('retry').hidden=false;}}

/* ---------------- Màn hình luyện tập thống nhất ---------------- */
let R=null;const IMG={};
function errMsg(e){const m=(e&&e.message)||'';
 if(/Khong co quyen/i.test(m))return 'Tài khoản hiện tại chưa mở được câu này. Hãy đăng nhập hoặc kiểm tra gói học.';
 if(/chua co dap so/i.test(m))return 'Câu này chưa có đáp số.';
 if(/Hoc sinh khong hop le/i.test(m))return 'Hồ sơ bé không hợp lệ. Hãy chọn lại bé đang học.';
 if(/tu doi chieu/i.test(m))return 'Câu này cần tự đối chiếu đáp số.';
 return 'Chưa xử lý được lúc này. Bạn thử lại sau ít phút.';}
function kidArg(o){if(kid)o.p_student=kid;return o;}
function needKid(){return user&&kids.length>1&&!kid;}
function opts(q){let d=q.phuong_an;if(typeof d==='string'){try{d=JSON.parse(d);}catch(e){d=null;}}
 if(Array.isArray(d))return d.map((o,i)=>({key:String(o.key||'ABCDEF'[i]).toUpperCase(),text:o.text||'',image:o.image||''}));return [];}
function optLabel(q,letter){const o=opts(q).find(x=>x.key===String(letter||'').trim().toUpperCase());return o&&o.text?letter+'. '+o.text:letter;}
function rich(s){return String(s||'').split(/\r?\n\s*\r?\n/).map(p=>'<p>'+esc(p).replace(/\r?\n/g,'<br>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')+'</p>').join('');}
function math(el){try{if(window.TBLMath)window.TBLMath.render(el);}catch(e){}}
async function signed(bucket,path){const k=bucket+'|'+path,c=IMG[k];if(c&&c.exp>Date.now())return c.url;const r=await sb.storage.from(bucket).createSignedUrl(path,120);if(r.error||!r.data)throw r.error||Error('img');IMG[k]={url:r.data.signedUrl,exp:Date.now()+100000};return r.data.signedUrl;}
function loadImgs(root,bucket){root.querySelectorAll('img[data-img]').forEach(img=>{signed(bucket,img.dataset.img).then(u=>{img.src=u;img.hidden=false;},()=>{img.insertAdjacentHTML('afterend','<span class="note">Chưa xem được hình của câu này.</span>');img.remove();});});}

async function start(){if($('start').disabled)return;if(!V2){legacyStart();return;}
 if(needKid()){$('status').textContent='Hãy chọn bé đang học trước khi bắt đầu.';$('kid').focus();return;}
 const sel=selection();if(!sel)return;const N=Number($('count').value)||10;$('start').disabled=true;$('status').textContent='Đang lấy câu hỏi…';
 try{const r=await listFor(sel,N,true);let items=r.items;for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}
  items=items.slice(0,N);if(!items.length){$('status').textContent='Chưa có câu phù hợp với lựa chọn này.';$('start').disabled=false;return;}
  const title=[$('exam').value===ALL?'Tất cả kỳ thi':$('exam').selectedOptions[0].text,$('exam').value===ALL?'':($('level').selectedOptions[0]||{}).text,src()==='topic'?($('topic').value===ALL?'Tổng hợp chuyên đề':$('topic').selectedOptions[0].text):src()==='paper'?($('paper').value===ALL?'Tất cả bộ đề':$('paper').selectedOptions[0].text):'Tổng hợp chuyên đề + bộ đề'].filter(Boolean).map(s=>s.replace(/ · .*$/,'')).join(' · ');
  runItems(items,title);$('start').disabled=false;
 }catch(e){$('status').textContent='Không lấy được câu hỏi. '+errMsg(e);$('start').disabled=false;}}
function runItems(items,title){R={items,title,idx:0,st:{}};items.forEach(q=>R.st[q.id]={hints:0,res:null,first:null,pick:'',fb:'',ans:''});
 $('tuy-chon').hidden=true;$('run').hidden=false;location.hash='luyen';renderQ();window.scrollTo(0,$('run').offsetTop-10);}
function stopRun(){R=null;$('run').hidden=true;$('tuy-chon').hidden=false;$('run').innerHTML='';if(location.hash==='#luyen')history.replaceState(null,'',location.pathname+location.search+'#tuy-chon');checkReady();}
function saveDraft(){if(!R)return;const q=R.items[R.idx],st=R.st[q.id];const a=$('q-ans');if(a)st.ans=a.value;const f=$('q-fb');if(f)st.fb=f.innerHTML;}
function dots(){return R.items.map((q,i)=>{const s=R.st[q.id];const c=s.res==='dung'?'d-ok':s.res==='sai'||s.res==='xem'?'d-bad':'';return '<button type="button" class="dot '+c+(i===R.idx?' cur':'')+'" data-go="'+i+'" aria-label="Câu '+(i+1)+'">'+(i+1)+'</button>';}).join('');}
function renderQ(){const q=R.items[R.idx],st=R.st[q.id],o=opts(q),mc=q.loai==='trac_nghiem'&&o.length,tdc=q.che_do_cham==='tu_doi_chieu',done=st.res==='dung'||st.res==='xem';
 const imgs=[q.hinh_anh].concat(Array.isArray(q.hinh_phu)?q.hinh_phu:[]).filter((h,i,a)=>h&&a.indexOf(h)===i);
 let h='<div class="run-top"><div><b>'+esc(R.title)+'</b><div class="note">Câu '+(R.idx+1)+'/'+R.items.length+' · '+(q.nguon==='bo_de'?'Bộ đề: ':'Chuyên đề: ')+esc(q.nguon_ten||'')+' · '+(mc?'Trắc nghiệm':'Tự luận')+'</div></div><button type="button" class="btn ghost" data-act="end">Kết thúc</button></div>';
 h+='<div class="dots">'+dots()+'</div><article class="qcard">';
 if(q.de_vi)h+='<div class="stmt">'+esc(q.de_vi)+'</div>';if(q.de_en)h+='<div class="stmt'+(q.de_vi?' en':'')+'">'+esc(q.de_en)+'</div>';
 h+=imgs.map((p,i)=>'<img class="qimg" data-img="'+esc(p)+'" alt="Hình '+(i+1)+' của câu '+(R.idx+1)+'" hidden>').join('');
 if(mc)h+='<div class="choices">'+o.map(x=>'<button type="button" class="choice'+(st.pick===x.key?' sel':'')+'" data-pick="'+esc(x.key)+'"'+(done?' disabled':'')+'><b>'+esc(x.key)+'.</b> '+esc(x.text)+(x.image?'<img data-img="'+esc(x.image)+'" alt="Phương án '+esc(x.key)+'" hidden>':'')+'</button>').join('')+'</div>';
 h+='<label class="lbl" for="q-work">Nháp – con làm ra giấy hoặc ghi cách giải ở đây (chỉ lưu trên máy này)</label><textarea id="q-work" rows="3"></textarea>';
 if(tdc)h+='<div class="row"><button type="button" data-act="doichieu"'+(done?' disabled':'')+'>Xem đáp số để tự đối chiếu</button></div>';
 else if(!mc)h+='<label class="lbl" for="q-ans">Đáp số của con</label><div class="row"><input id="q-ans" autocomplete="off" placeholder="Nhập đáp số"'+(done?' disabled':'')+'><button type="button" data-act="check"'+(done?' disabled':'')+'>Kiểm tra</button></div>';
 else h+='<div class="row"><button type="button" data-act="check"'+(done?' disabled':'')+'>Kiểm tra</button></div>';
 h+='<div class="row"><button type="button" class="btn ghost" data-act="hint1"'+(q.co_goi_y_1?'':' disabled title="Câu này chưa có gợi ý"')+'>Gợi ý 1</button><button type="button" class="btn ghost" data-act="hint2"'+(q.co_goi_y_2?'':' disabled title="Câu này chưa có gợi ý 2"')+'>Gợi ý 2</button>'+(tdc?'':'<button type="button" class="btn ghost" data-act="reveal"'+(done?' disabled':'')+'>Xem đáp án / lời giải</button>')+'</div>';
 h+='<div id="q-fb" aria-live="polite">'+(st.fb||'')+'</div></article>';
 h+='<div class="row nav"><button type="button" class="btn ghost" data-act="prev"'+(R.idx?'':' disabled')+'>← Câu trước</button>'+(R.idx<R.items.length-1?'<button type="button" data-act="next">Câu tiếp →</button>':'<button type="button" class="gold" data-act="end">Xem kết quả</button>')+'</div>';
 if(!user)h+='<p class="note">Con đang luyện với tư cách khách nên kết quả chưa được lưu. Đăng nhập để lưu tiến độ.</p>';
 const run=$('run');run.innerHTML=h;const a=$('q-ans');if(a)a.value=st.ans||'';
 try{$('q-work').value=localStorage.getItem('lt-work:'+q.id)||'';}catch(e){}
 math(run);loadImgs(run,q.kho||'hinh-cau-hoi');}
function fb(kind,html,add){const f=$('q-fb');const d='<div class="fb '+kind+'">'+html+'</div>';if(add)f.insertAdjacentHTML('beforeend',d);else f.innerHTML=d;math(f);R.st[R.items[R.idx].id].fb=f.innerHTML;}
function mark(res){const q=R.items[R.idx],st=R.st[q.id];if(st.first===null)st.first=res;if(st.res!=='dung')st.res=res;}
async function act(name,btn){const q=R.items[R.idx],st=R.st[q.id];
 if(needKid()&&['check','reveal','doichieu','tudung','tusai'].includes(name)){fb('info','Hãy chọn bé đang học (ở phần Thiết lập) trước khi kiểm tra.');return;}
 if(name==='check'){let ans;if(q.loai==='trac_nghiem'&&opts(q).length){ans=st.pick;if(!ans){fb('info','Con hãy chọn một phương án trước khi kiểm tra.');return;}}else{ans=($('q-ans').value||'').trim();st.ans=ans;if(!ans){fb('info','Hãy nhập đáp số của con trước khi kiểm tra.');return;}}
  btn.disabled=true;const r=await sb.rpc('luyen_check',kidArg({p_problem:q.id,p_answer:ans,p_hints:st.hints}));btn.disabled=false;
  if(r.error){fb('bad',esc(errMsg(r.error)));return;}
  if(r.data&&r.data.correct){mark('dung');fb('good','<b>✓ Chính xác!</b> Đáp án: <b>'+esc(q.loai==='trac_nghiem'?optLabel(q,r.data.dap_so):r.data.dap_so)+'</b>'+(r.data.loi_giai?'<div class="sol">'+rich(r.data.loi_giai)+'</div>':''));renderQ();}
  else{mark('sai');fb('bad','Chưa đúng. Con thử lại, hoặc xem gợi ý nhé.');R.st[q.id].fb=$('q-fb').innerHTML;$('run').querySelector('.dots').innerHTML=dots();}
  return;}
 if(name==='hint1'||name==='hint2'){const lv=name==='hint1'?1:2;if(lv===2&&st.hints<1){fb('info','Hãy xem gợi ý 1 trước nhé.',true);return;}
  btn.disabled=true;const r=await sb.rpc('luyen_hint',{p_problem:q.id,p_level:lv});btn.disabled=false;if(r.error){fb('bad',esc(errMsg(r.error)),true);return;}
  st.hints=Math.max(st.hints,lv);fb('hint',r.data?'<b>Gợi ý '+lv+':</b> '+esc(r.data):'Câu này chưa có gợi ý mức '+lv+'.',true);return;}
 if(name==='reveal'){if(!window.confirm('Xem đáp án sẽ không được tính là con tự giải. Tiếp tục?'))return;
  btn.disabled=true;const r=await sb.rpc('luyen_reveal',kidArg({p_problem:q.id}));btn.disabled=false;if(r.error){fb('bad',esc(errMsg(r.error)),true);return;}
  mark('xem');fb('info','Đáp án: <b>'+esc(q.loai==='trac_nghiem'?optLabel(q,r.data.dap_so):r.data.dap_so)+'</b>'+(r.data.loi_giai?'<div class="sol">'+rich(r.data.loi_giai)+'</div>':''));renderQ();return;}
 if(name==='doichieu'){btn.disabled=true;const r=await sb.rpc('luyen_reveal',kidArg({p_problem:q.id,p_doi_chieu:true}));btn.disabled=false;if(r.error){fb('bad',esc(errMsg(r.error)));return;}
  fb('info','Đáp số: <b>'+esc(r.data.dap_so)+'</b>'+(r.data.loi_giai?'<div class="sol">'+rich(r.data.loi_giai)+'</div>':'')+'<div class="row">Con đối chiếu bài làm: <button type="button" data-act="tudung">✓ Con làm đúng</button><button type="button" class="btn ghost" data-act="tusai">✗ Con làm chưa đúng</button></div>');return;}
 if(name==='tudung'||name==='tusai'){const dung=name==='tudung';btn.disabled=true;const r=await sb.rpc('luyen_tu_cham',kidArg({p_problem:q.id,p_dung:dung,p_hints:st.hints}));btn.disabled=false;if(r.error){fb('bad',esc(errMsg(r.error)),true);return;}
  mark(dung?'dung':'sai');if(dung)st.res='dung';fb(dung?'good':'info',dung?'<b>✓ Tuyệt vời!</b> Đã ghi nhận con làm đúng.':'Đã ghi nhận. Câu này sẽ có trong phần Luyện lại câu sai.');renderQ();return;}}
function summary(){saveDraft();const its=R.items,ok=its.filter(q=>R.st[q.id].first==='dung').length,fix=its.filter(q=>R.st[q.id].first==='sai'&&R.st[q.id].res==='dung').length,xem=its.filter(q=>R.st[q.id].res==='xem').length,skip=its.filter(q=>!R.st[q.id].res).length;
 const wrong=its.filter(q=>{const s=R.st[q.id];return s.res&&s.first!=='dung';}),left=its.filter(q=>!R.st[q.id].res);
 $('run').innerHTML='<div class="run-top"><div><b>'+esc(R.title)+'</b><div class="note">Kết quả lượt luyện</div></div></div><div class="sum"><div><b>'+ok+'</b><span>đúng ngay lần đầu</span></div><div><b>'+fix+'</b><span>đúng sau khi sửa</span></div><div><b>'+xem+'</b><span>xem đáp án</span></div><div><b>'+skip+'</b><span>chưa làm</span></div></div>'+
 (wrong.length?'<p>Câu làm sai hoặc phải xem đáp án: '+wrong.map(q=>'Câu '+(its.indexOf(q)+1)).join(', ')+'.</p>':(left.length?'':'<p>Con làm đúng tất cả ngay lần đầu. Tuyệt vời!</p>'))+
 (left.length?'<p>Câu chưa làm: '+left.map(q=>'Câu '+(its.indexOf(q)+1)).join(', ')+'.</p>':'')+
 (user?'':'<p class="note">Kết quả của khách không được lưu. Đăng nhập để lưu tiến độ học tập.</p>')+
 '<div class="row">'+(wrong.length?'<button type="button" data-act="retry">Luyện lại '+wrong.length+' câu sai</button>':'')+(left.length?'<button type="button" class="btn ghost" data-act="left">Làm tiếp '+left.length+' câu chưa làm</button>':'')+'<button type="button" class="gold" data-act="again">Lượt mới cùng lựa chọn</button><button type="button" class="btn ghost" data-act="setup">Thiết lập bài khác</button></div>';
 R.wrong=wrong;R.left=left;}
document.addEventListener('click',e=>{const run=$('run');if(!run||run.hidden||!R)return;const b=e.target.closest('button');if(!b||!run.contains(b))return;
 if(b.dataset.pick){const st=R.st[R.items[R.idx].id];st.pick=b.dataset.pick;run.querySelectorAll('.choice').forEach(x=>x.classList.toggle('sel',x===b));return;}
 if(b.dataset.go){saveDraft();R.idx=Number(b.dataset.go);renderQ();return;}
 const a=b.dataset.act;if(!a)return;
 if(a==='prev'){saveDraft();R.idx--;renderQ();return;}if(a==='next'){saveDraft();R.idx++;renderQ();return;}
 if(a==='end'){summary();return;}if(a==='setup'){stopRun();return;}
 if(a==='retry'){runItems(R.wrong.slice(),R.title.replace(/ · (Luyện lại câu sai|Câu chưa làm)$/,'')+' · Luyện lại câu sai');return;}
 if(a==='left'){runItems(R.left.slice(),R.title.replace(/ · (Luyện lại câu sai|Câu chưa làm)$/,'')+' · Câu chưa làm');return;}
 if(a==='again'){stopRun();start();return;}
 act(a,b);});
document.addEventListener('input',e=>{if(e.target&&e.target.id==='q-work'&&R){try{const k='lt-work:'+R.items[R.idx].id;if(e.target.value)localStorage.setItem(k,e.target.value);else localStorage.removeItem(k);}catch(x){}}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='q-ans'){e.preventDefault();const b=$('run').querySelector('[data-act="check"]');if(b&&!b.disabled)b.click();}});
window.addEventListener('hashchange',()=>{if(R&&location.hash!=='#luyen')stopRun();});

$('grade').addEventListener('change',()=>{extraLevel=null;updateExam();renderOverview();});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ov]');if(b)pickOverview(Number(b.dataset.ov));});$('source').addEventListener('change',()=>updateExam($('exam').value));$('exam').addEventListener('change',()=>updateLevel());$('level').addEventListener('change',updateSelection);
$('topic').addEventListener('change',()=>checkReady());$('paper').addEventListener('change',()=>checkReady());$('loai').addEventListener('change',()=>checkReady());$('muc').addEventListener('change',()=>{if(V2)checkReady();});$('count').addEventListener('change',()=>{if(V2)checkReady();});
$('kid').addEventListener('change',()=>{kid=$('kid').value||null;try{if(user){if(kid)localStorage.setItem('tbl_kid:'+user.id,kid);else localStorage.removeItem('tbl_kid:'+user.id);}}catch(e){}});
$('retry').addEventListener('click',load);
$('start').addEventListener('click',start);load();
})();
