#!/usr/bin/env node
/* CR-EXAM-01 · Theo dõi nguồn chính thức của các kỳ thi (chạy hằng ngày bằng GitHub Actions).
 *
 * - Lấy danh sách nguồn đang theo dõi qua RPC competition_bot_sources (cần khoá TBL_BOT_TOKEN).
 * - Tải từng trang, chuẩn hoá chữ, tính SHA-256; nếu khác lần trước thì trích xuất bằng QUY TẮC cố định
 *   (biểu thức chính quy + từ khoá), KHÔNG dùng AI, KHÔNG suy đoán: ngày thi, hạn đăng ký, lệ phí, hình thức,
 *   địa điểm, khối lớp, liên kết thông báo / tài liệu mới.
 * - Gửi kết quả qua RPC competition_bot_ingest: máy chủ so với dữ liệu hiện có và chỉ tạo ĐỀ XUẤT CHỜ DUYỆT
 *   (kèm URL nguồn, trích đoạn, ngày kiểm tra). Không có quyền sửa hồ sơ / mùa thi / công bố.
 *
 * Chạy thử không cần khoá, không ghi gì:  node competition-watch.mjs --dry-run https://kangaroo-math.vn/
 * Biến môi trường: TBL_BOT_TOKEN (bí mật, chỉ để trong GitHub Secrets). URL và khoá anon là công khai.
 */
import { createHash } from 'node:crypto';

const SB = 'https://vmttxgndosucjpysdrzg.supabase.co';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZtdHR4Z25kb3N1Y2pweXNkcnpnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkzMTE5NjcsImV4cCI6MjEwNDg4Nzk2N30.q79YcNPMQhhtOhp3ei1kWV03_TdORAx1PnJi3BgYXlU';
const UA = 'TBL-CompetitionWatch/1.0 (+https://toanbaclong.com/ky-thi/)';
const MAX_BYTES = 3 * 1024 * 1024;

/* ---------------- tải trang ---------------- */
async function fetchPage(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: ctl.signal, headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml,application/pdf;q=0.8,*/*;q=0.5', 'Accept-Language': 'vi,en;q=0.8' } });
    const buf = Buffer.from(await r.arrayBuffer()).subarray(0, MAX_BYTES);
    return { status: r.status, type: r.headers.get('content-type') || '', buf, finalUrl: r.url || url };
  } finally { clearTimeout(t); }
}

/* ---------------- HTML → chữ ---------------- */
const ENT = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»' };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}
function htmlToText(html) {
  return decode(html
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|hr)\b[^>]*>/gi, '\n')
    .replace(/<\/(p|li|h[1-6]|div|tr|td|th|section|article|header|footer|blockquote|dd|dt)>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .normalize('NFC')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
function titleOf(html) { const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i); return m ? decode(m[1]).replace(/\s+/g, ' ').trim().slice(0, 300) : ''; }
function linksOf(html, base) {
  const out = [], seen = new Set();
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(decode(m[1]).trim(), base); } catch { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    u.hash = ''; const href = u.href; if (seen.has(href)) continue; seen.add(href);
    const text = decode(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 200);
    out.push({ url: href, text });
    if (out.length >= 300) break;
  }
  return out;
}

/* ---------------- trích xuất bằng quy tắc ---------------- */
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12, jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
function iso(y, m, d) {
  y = +y; m = +m; d = +d;
  if (!(y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d)); if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
function datesIn(line) {
  const out = [];
  const push = (idx, v) => { if (v) out.push({ idx, v }); };
  for (const m of line.matchAll(/(?<!\d)(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(20\d{2})(?!\d)/g)) push(m.index, iso(m[3], m[2], m[1]));
  for (const m of line.matchAll(/ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s*(?:năm|,)?\s*(20\d{2})/gi)) push(m.index, iso(m[3], m[2], m[1]));
  for (const m of line.matchAll(/(\d{1,2})(?:st|nd|rd|th)?\s+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.?,?\s+(20\d{2})/gi)) push(m.index, iso(m[3], MONTHS[m[2].toLowerCase()], m[1]));
  for (const m of line.matchAll(/(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})/gi)) push(m.index, iso(m[3], MONTHS[m[1].toLowerCase()], m[2]));
  return out;
}
const KW = {
  registration_deadline: /(hạn\s*(chót)?\s*(đăng\s*k[ýí]|nộp)|đăng\s*k[ýí]\s*(trước|đến\s*hết|đến\s*ngày|chậm\s*nhất)|kết\s*thúc\s*đăng\s*k[ýí]|đóng\s*cổng\s*đăng\s*k[ýí]|registration\s*(deadline|closes?)|deadline)/gi,
  exam_date: /(ngày\s*thi|thi\s*vào\s*ngày|lịch\s*thi|thời\s*gian\s*thi|ngày\s*tổ\s*chức\s*thi|tổ\s*chức\s*thi\s*vào|kỳ\s*thi\s*(sẽ\s*)?(diễn\s*ra|được\s*tổ\s*chức)|exam\s*date|competition\s*date|contest\s*date)/gi
};
function classify(line, idx) {
  const before = line.slice(Math.max(0, idx - 90), idx).toLowerCase();
  let best = null, pos = -1;
  for (const [field, re] of Object.entries(KW)) { re.lastIndex = 0; let m; while ((m = re.exec(before))) { if (m.index >= pos) { pos = m.index; best = field; } } }
  return best;
}
function excerpt(line) { return line.length > 300 ? line.slice(0, 297) + '…' : line; }

export function extract(text, pageUrl) {
  const lines = text.split('\n').flatMap(l => l.length > 400 ? l.split(/(?<=[.;!?])\s+/) : [l]).map(l => l.trim()).filter(l => l.length >= 6);
  const cand = [];
  for (const line of lines) {
    for (const d of datesIn(line)) { const f = classify(line, d.idx); if (f) cand.push({ field: f, value: d.v, excerpt: excerpt(line) }); }
  }
  const examYears = [...new Set(cand.filter(c => c.field === 'exam_date').map(c => +c.value.slice(0, 4)))];
  const examDates = cand.filter(c => c.field === 'exam_date').map(c => c.value);
  const pageYear = examYears.length === 1 ? examYears[0] : null;
  const out = [];
  for (const c of cand) {
    let season = +c.value.slice(0, 4), ambiguous = false;
    if (c.field === 'registration_deadline') {
      if (pageYear) {
        const ex = examDates.find(x => +x.slice(0, 4) === pageYear);
        const gap = (Date.parse(ex) - Date.parse(c.value)) / 864e5;
        if (gap >= 0 && gap <= 270) season = pageYear; else ambiguous = true;
      } else ambiguous = true;
    }
    out.push({ field: c.field, season_year: season, value: c.value, excerpt: c.excerpt, evidence_url: pageUrl, ambiguous });
  }
  for (const line of lines) {
    const low = line.toLowerCase();
    const yearInLine = (line.match(/(?<!\d)(20\d{2})(?!\d)/) || [])[1];
    const season = yearInLine ? +yearInLine : pageYear;
    if (/(lệ\s*phí|phí\s*(dự\s*thi|đăng\s*k[ýí]|tham\s*dự|thi)|registration\s*fee|entry\s*fee)/i.test(line)) {
      const m = line.match(/(\d{1,3}(?:[.,]\d{3})+|\d{5,8})\s*(?:đ|đồng|vnđ|vnd)(?![a-zà-ỹ])/i);
      if (m) { const n = Number(m[1].replace(/[.,]/g, '')); if (n >= 10000 && n <= 20000000) out.push({ field: 'fee_vnd', season_year: season, value: n, excerpt: excerpt(line), evidence_url: pageUrl, ambiguous: !season }); }
    }
    if (/hình\s*thức\s*(thi|dự\s*thi|tổ\s*chức)/i.test(line)) {
      const on = /(trực\s*tuyến|online)/i.test(line), off = /(trực\s*tiếp|offline|tập\s*trung|trên\s*giấy)/i.test(line);
      if (on || off) out.push({ field: 'mode', season_year: season, value: on && off ? 'Trực tiếp và trực tuyến' : (on ? 'Trực tuyến' : 'Trực tiếp'), excerpt: excerpt(line), evidence_url: pageUrl, ambiguous: !season });
    }
    const loc = line.match(/địa\s*điểm\s*(?:thi|tổ\s*chức|dự\s*thi)?\s*[:：]\s*(.{5,150})/i);
    if (loc) out.push({ field: 'location', season_year: season, value: loc[1].trim().replace(/[.;,]$/, ''), excerpt: excerpt(line), evidence_url: pageUrl, ambiguous: !season });
    const gr = low.match(/(dành\s*cho|đối\s*tượng[^:]{0,20}:?)[^.]{0,60}?(?:lớp|khối)\s*(\d{1,2})\s*(?:đến|-|–|tới)\s*(?:lớp|khối)?\s*(\d{1,2})/i);
    if (gr && +gr[2] <= +gr[3] && +gr[3] <= 12) out.push({ field: 'grades', season_year: season, value: `${+gr[2]}-${+gr[3]}`, excerpt: excerpt(line), evidence_url: pageUrl, ambiguous: !season });
  }
  // Nhiều giá trị khác nhau cho cùng (trường, mùa) → đánh dấu mơ hồ, Admin phải tự kiểm.
  const groups = {};
  for (const p of out) { const k = p.field + '|' + p.season_year; (groups[k] ||= new Set()).add(JSON.stringify(p.value)); }
  const seen = new Set(), res = [];
  for (const p of out) {
    if (groups[p.field + '|' + p.season_year].size > 1) p.ambiguous = true;
    const k = p.field + '|' + p.season_year + '|' + JSON.stringify(p.value); if (seen.has(k)) continue; seen.add(k);
    if (!p.season_year) p.ambiguous = true;
    res.push(p);
  }
  return res.slice(0, 40);
}
const NEWS = /(thông\s*báo|thể\s*lệ|quy\s*chế|đăng\s*k[ýí]|lịch\s*thi|kết\s*quả|đề\s*thi|announcement|rules|registration|thong-bao|the-le|quy-che|dang-ky|lich-thi|ket-qua|\.pdf(\?|$))/i;
export function newLinks(links, lastLinks, pageUrl) {
  if (!Array.isArray(lastLinks) || !lastLinks.length) return []; // lần đầu: chỉ lấy mốc, không đề xuất
  const old = new Set(lastLinks.map(l => l.url || l));
  return links.filter(l => !old.has(l.url) && NEWS.test(l.url + ' ' + l.text)).slice(0, 10).map(l => {
    const y = (l.text + ' ' + l.url).match(/(?<!\d)(20\d{2})(?!\d)/);
    const doc = /(\.pdf(\?|$)|thể\s*lệ|quy\s*chế|the-le|quy-che|rules)/i.test(l.url + ' ' + l.text);
    return { field: doc ? 'tai_lieu_moi' : 'thong_bao_moi', season_year: y ? +y[1] : null, value: { title: l.text || l.url, url: l.url }, excerpt: (l.text || l.url).slice(0, 300), evidence_url: l.url, ambiguous: false };
  });
}

/* ---------------- Supabase RPC ---------------- */
async function rpc(name, args) {
  const r = await fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const t = await r.text(); if (!r.ok) throw new Error(`${name}: HTTP ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

/* Tôn trọng robots.txt và thông báo chặn truy cập tự động của trang nguồn: không cố vượt, chỉ ghi lỗi để Admin tự kiểm tra. */
const robotsCache = new Map();
export function robotsAllows(txt, path, agent = 'tbl-competitionwatch') {
  const groups = []; let cur = null, lastWasAgent = false;
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (!lastWasAgent || !cur) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); lastWasAgent = true; continue; }
    lastWasAgent = false; if (!cur) continue;
    if (k === 'disallow' || k === 'allow') cur.rules.push({ allow: k === 'allow', p: v });
  }
  const pick = groups.filter(g => g.agents.some(a => a !== '*' && agent.includes(a))); const use = pick.length ? pick : groups.filter(g => g.agents.includes('*'));
  let best = null;
  for (const g of use) for (const r of g.rules) { if (!r.p) continue; const pre = r.p.replace(/\*.*$/, '').replace(/\$$/, ''); if (path.startsWith(pre) && (!best || pre.length > best.len || (pre.length === best.len && r.allow))) best = { len: pre.length, allow: r.allow }; }
  return !best || best.allow;
}
async function allowedByRobots(url) {
  const u = new URL(url); let txt = robotsCache.get(u.origin);
  if (txt === undefined) { try { const r = await fetchPage(u.origin + '/robots.txt'); txt = r.status < 400 ? r.buf.toString('utf8') : ''; } catch { txt = ''; } robotsCache.set(u.origin, txt); }
  return robotsAllows(txt, u.pathname + u.search);
}
const BLOCKED = /(automated access[^.]{0,80}blocked|verify you are (a )?human|cf-chl-|<title>\s*just a moment|attention required! \| cloudflare)/i;

async function inspect(src) {
  const payload = { http_status: null, hash: null, title: null, excerpt: null, links: [], proposals: [], error: null };
  try {
    if (!(await allowedByRobots(src.url))) { payload.error = 'robots.txt không cho phép truy cập tự động — cần Admin tự kiểm tra nguồn này'; return payload; }
    const pg = await fetchPage(src.url);
    if (BLOCKED.test(pg.buf.subarray(0, 20000).toString('utf8'))) { payload.http_status = pg.status; payload.error = 'Trang chặn truy cập tự động — cần Admin tự kiểm tra nguồn này'; return payload; }
    payload.http_status = pg.status;
    if (pg.status >= 400) { payload.error = `HTTP ${pg.status}`; return payload; }
    if (/pdf/i.test(pg.type)) { payload.hash = createHash('sha256').update(pg.buf).digest('hex'); payload.title = 'PDF'; return payload; }
    const html = pg.buf.toString('utf8');
    const text = htmlToText(html);
    payload.hash = createHash('sha256').update(text).digest('hex');
    payload.title = titleOf(html);
    payload.excerpt = text.slice(0, 4000);
    payload.links = linksOf(html, pg.finalUrl);
    if (src.last_hash && src.last_hash === payload.hash) return payload; // không đổi: không trích xuất
    payload.proposals = [...extract(text, src.url), ...newLinks(payload.links, src.last_links, src.url)];
  } catch (e) { payload.error = String(e && e.message || e).slice(0, 300); }
  return payload;
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--dry-run') {
    for (const url of args.slice(1)) { const p = await inspect({ url, last_hash: null, last_links: [] }); console.log(JSON.stringify({ url, http: p.http_status, error: p.error, title: p.title, hash: p.hash, links: p.links.length, proposals: p.proposals }, null, 2)); }
    return;
  }
  const token = process.env.TBL_BOT_TOKEN;
  if (!token) { console.log('::notice::Chưa cấu hình secret TBL_BOT_TOKEN — bỏ qua (xem DEPLOY_CR_EXAM_01.md).'); return; }
  const sources = await rpc('competition_bot_sources', { p_token: token });
  console.log(`Nguồn cần kiểm tra: ${sources.length}`);
  let changed = 0, proposals = 0, errors = 0;
  for (const src of sources) {
    const p = await inspect(src);
    try {
      const r = await rpc('competition_bot_ingest', { p_token: token, p_source: src.id, p_payload: p });
      if (r && r.changed) changed++; proposals += (r && r.proposals_new) || 0;
      console.log(`${src.profile_code} ${src.url} → HTTP ${p.http_status ?? '-'}${p.error ? ' lỗi: ' + p.error : ''} · ${r && r.changed ? 'CÓ thay đổi' : 'không đổi'} · đề xuất mới ${(r && r.proposals_new) || 0}`);
    } catch (e) { errors++; console.log(`::warning::${src.url}: ${e.message}`); }
    if (p.error) errors++;
    await new Promise(r => setTimeout(r, 1500)); // lịch sự với máy chủ BTC
  }
  console.log(`Xong: ${sources.length} nguồn · ${changed} thay đổi · ${proposals} đề xuất chờ duyệt · ${errors} lỗi.`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const fs = await import('node:fs');
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Theo dõi nguồn kỳ thi\n- Nguồn: ${sources.length}\n- Có thay đổi: ${changed}\n- Đề xuất chờ duyệt mới: ${proposals}\n- Lỗi: ${errors}\n\nDuyệt tại Admin → Thông tin Olympic → Thông tin mới phát hiện.\n`);
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('competition-watch.mjs')) {
  main().catch(e => { console.error(e); process.exit(1); });
}
