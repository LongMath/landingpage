(function(){'use strict';
// CR-PR-01: one selector for topic practice and existing paper engine.
const SUPABASE_URL='https://vmttxgndosucjpysdrzg.supabase.co';
const SUPABASE_ANON_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZtdHR4Z25kb3N1Y2pweXNkcnpnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkzMTE5NjcsImV4cCI6MjEwNDg4Nzk2N30.q79YcNPMQhhtOhp3ei1kWV03_TdORAx1PnJi3BgYXlU';
const $=id=>document.getElementById(id);
let sb,exams=[],levels=[],topics=[],papers=[],availabilitySeq=0;
const params=new URLSearchParams(location.search);
function fill(id,rows,label){const el=$(id);el.replaceChildren(new Option(label,''));rows.forEach(x=>el.add(new Option(x.ten,x.id)));el.disabled=!rows.length;}
function levelInGrade(lv){const g=Number($('grade').value);return !g||(lv.khoi_tu!==null&&lv.khoi_den!==null&&g>=lv.khoi_tu&&g<=lv.khoi_den);}
function eligibleLevels(){const source=$('source').value;return levels.filter(l=>levelInGrade(l)&&(source==='topic'?topics.some(t=>t.level_id===l.id):papers.some(p=>p.level_id===l.id)));}
function updateExam(keep){const ll=eligibleLevels(),ex=exams.filter(e=>ll.some(l=>l.exam_id===e.id));fill('exam',ex,'Chọn kỳ thi');if(keep&&ex.some(e=>e.id===keep))$('exam').value=keep;updateLevel();}
function updateLevel(keep){const ll=eligibleLevels().filter(l=>l.exam_id===$('exam').value);fill('level',ll,'Chọn cấp độ');if(keep&&ll.some(l=>l.id===keep))$('level').value=keep;updateSelection();}
function updateSelection(){const source=$('source').value,lv=$('level').value;const isPaper=source==='paper';$('topic-wrap').hidden=isPaper;$('paper-wrap').hidden=!isPaper;$('count-wrap').hidden=isPaper;$('muc-wrap').hidden=isPaper;fill('topic',source==='topic'?topics.filter(x=>x.level_id===lv):[],'Chọn chuyên đề');fill('paper',source==='paper'?papers.filter(x=>x.level_id===lv):[],'Chọn bộ đề');$('start').disabled=true;$('status').textContent=lv?'Chọn '+(isPaper?'bộ đề':'chuyên đề')+' để tiếp tục.':'Chọn kỳ thi và cấp độ.';}
async function checkReady(){const seq=++availabilitySeq;const isPaper=$('source').value==='paper';const id=$(isPaper?'paper':'topic').value;$('start').disabled=true;if(!id)return;
if(isPaper){$('status').textContent='Đề đã đăng. Bấm Bắt đầu để tới trang Luyện đề; hệ thống kiểm tra quyền truy cập trước khi làm.';$('start').disabled=false;return;}
$('status').textContent='Đang kiểm tra số bài tập của chuyên đề…';
try{const r=await sb.from('problems').select('id',{count:'exact',head:true}).eq('topic_id',id).eq('trang_thai','da_dang').eq('loai','tu_luan');if(seq!==availabilitySeq)return;if(r.error)throw r.error;
const n=r.count||0;$('start').disabled=n===0;$('status').textContent=n?'Có '+n+' bài tự luận đã đăng. Con có thể tự làm, xem gợi ý và kiểm tra đáp án.':'Chuyên đề chưa có bài tự luận phù hợp. Hãy chọn chuyên đề khác hoặc chuyển sang Theo bộ đề.';
}catch(e){if(seq!==availabilitySeq)return;$('status').textContent='Không kiểm tra được số câu theo quyền hiện tại. Vui lòng thử lại.';}}
function preselect(){let g=params.get('khoi')||'';if(/^[1-5]$/.test(g))$('grade').value=g;else g='';let src=params.get('nguon');if(src==='paper')$('source').value='paper';
// Legacy ?cap=... links are retained for old shared URLs.
const cap=(params.get('cap')||'').normalize('NFC').trim().toLowerCase();
if($('grade').value && $('source').value==='topic' && !eligibleLevels().length && levels.some(l=>levelInGrade(l)&&papers.some(p=>p.level_id===l.id)))$('source').value='paper';
const lv=cap?levels.find(l=>String(l.ten||'').normalize('NFC').trim().toLowerCase()===cap&&eligibleLevels().some(x=>x.id===l.id)):null;
updateExam(lv?lv.exam_id:'');if(lv&&$('exam').value===lv.exam_id){updateLevel(lv.id);}
}
async function load(){availabilitySeq++;$('retry').hidden=true;$('start').disabled=true;$('status').textContent='Đang tải kho câu hỏi…';try{
if(!window.supabase)throw Error('SDK chưa tải');sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const [e,l,t,p]=await Promise.all([
sb.from('exams').select('id,ma,ten').order('thu_tu'),
sb.from('exam_levels').select('id,exam_id,ten,khoi_tu,khoi_den').eq('trang_thai','da_dang').order('thu_tu'),
sb.from('topics').select('id,level_id,ten').eq('trang_thai','da_dang').order('thu_tu'),
sb.from('papers').select('id,level_id,ten,loai').eq('trang_thai','da_dang').order('thu_tu')]);
if([e,l,t,p].some(x=>x.error))throw Error('Không tải được danh mục');
exams=e.data||[];levels=l.data||[];topics=t.data||[];papers=p.data||[];
preselect();if(!eligibleLevels().length)$('status').textContent='Không có dữ liệu đã đăng phù hợp với lựa chọn này.';
}catch(e){$('status').textContent='Không tải được danh mục. Hãy kiểm tra mạng và thử lại.';$('retry').hidden=false;}}
$('grade').addEventListener('change',()=>updateExam());$('source').addEventListener('change',()=>updateExam());$('exam').addEventListener('change',()=>updateLevel());$('level').addEventListener('change',updateSelection);$('topic').addEventListener('change',checkReady);$('paper').addEventListener('change',checkReady);
$('retry').addEventListener('click',load);
$('start').addEventListener('click',()=>{if($('start').disabled)return;
if($('source').value==='paper'){
const paper=papers.find(p=>p.id===$('paper').value);const e=exams.find(x=>x.id===$('exam').value);
const q=new URLSearchParams({loai:paper.loai||'luyen_de',de:paper.id});if(e)q.set('ky_thi',e.ma||e.id);location.href='thi-thu.html?'+q.toString();return;}
const q=new URLSearchParams({mode:'practice',count:$('count').value,muc:$('muc').value});location.href='chuyen-de.html?'+q.toString()+'#'+encodeURIComponent($('topic').value);
});load();
})();
