// Phần giao diện phủ trên bản đồ: nhãn nổi, dải tên công trình, danh sách, bản đồ thu nhỏ, đồng hồ, thanh thời gian, cài đặt.
import { icon } from './icons.gen.js';
import { CATS, PLACES, productsOf } from './lots.js';
import { EN, tr, translatePage, wireLangSwitch } from './en.js';
import { ABOUT } from './about.js';
import { PRESETS, ORDER } from './weather.js';
import { skyGradientStops } from './sky.js';
import { describe, compass, WEEKDAY } from './live.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// chỉ cho phép liên kết http(s), tránh lỡ tay gắn javascript: hay data: vào lots.js
const PANELS = ['places', 'settings', 'wxpanel', 'about', 'resident'];
const DEG = EN ? '°C' : '°';   // người Mỹ quen độ F, nên bản tiếng Anh ghi rõ độ C
// ô dự báo một ngày (chữ đặt bằng textContent, không ghép HTML từ dữ liệu)
function dayCell(d, i) {
  const c = document.createElement('div'), w = describe(d.code); c.className = 'wx-day'; c.title = w.label;
  const top = document.createElement('div'); top.textContent = i === 0 ? tr('Hôm nay') : EN ? `${WEEKDAY[d.wd]} ${d.d}` : `${WEEKDAY[d.wd]} ${d.d}/${d.m}`; c.appendChild(top);
  const ic = document.createElement('span'); ic.innerHTML = icon(w.icon); c.appendChild(ic.firstChild);
  const t = document.createElement('b'); t.textContent = `${Math.round(d.max)}° / ${Math.round(d.min)}${DEG}`; c.appendChild(t);
  if (d.pop !== null && d.pop !== undefined) { const r = document.createElement('div'); r.textContent = tr('Mưa {0}%', Math.round(d.pop)); c.appendChild(r); }
  return c;
}
function chip(ic, lead, strong) { const c = document.createElement('span'); c.className = 'lt-chip'; c.innerHTML = icon(ic); c.appendChild(document.createTextNode(lead)); const b = document.createElement('b'); b.textContent = strong; c.appendChild(b); return c; }
export const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '#');
// giờ, phút để hiện: cắt xuống phút đang chạy như đồng hồ thật (10:45:40 là 10:45; 1e-6 bù sai số số thực); near: làm tròn tới phút gần nhất, cho giờ mặt trời mọc, lặn
export const hhmm = (hour, near = false) => { const m = ((Math.floor(hour * 60 + (near ? 0.5 : 1e-6)) % 1440) + 1440) % 1440; return [String(Math.floor(m / 60)).padStart(2, '0'), String(m % 60).padStart(2, '0')]; };
// màu nhóm sáng hơn một chút để chữ đọc rõ trên nền kính tối
const tint = (hex, k = 0.45) => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, f = (v) => Math.round(v + (255 - v) * k); return `rgb(${f(r)}, ${f(g)}, ${f(b)})`; };
// thẻ cư dân: các công trình bấm vào được, xếp theo nhóm như danh sách Các điểm; giờ ghé theo giờ trên máy người xem
const RESIDENT_LOTS = Object.keys(CATS).flatMap((k) => PLACES.filter((l) => l.cat === k && l.click !== false));
const pad2 = (n) => String(n).padStart(2, '0');
// ngày dd/mm/yyyy; short: bỏ năm nếu là năm nay, năm khác thì ghi hai số cuối
const dayOf = (ms, short = false) => { const d = new Date(ms), y = d.getFullYear();
  if (EN) return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', ...(short && y === new Date().getFullYear() ? {} : { year: 'numeric' }) });   // chữ tháng, để không lẫn ngày với tháng
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}` + (!short ? `/${y}` : y === new Date().getFullYear() ? '' : `/${String(y).slice(2)}`); };
const timeOf = (ms) => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
// độ nghiêng của con dấu theo mã công trình: cố định, để vẽ lại thẻ không bị xoay khác đi
const tiltOf = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (h % 15) - 7; };
// nội dung bảng Giới thiệu (dùng cả cho màn hình không có WebGL): chữ lấy từ about.js, sản phẩm lấy từ trường products trong lots.js.
// Địa chỉ email lưu hai mảnh, chỉ ghép lúc chạy, để trong file HTML không có nguyên địa chỉ cho máy quét thư rác nhặt.
// products = false: bỏ danh sách sản phẩm (màn hình không có WebGL bản tiếng Anh đã có danh sách đó ngay phía trên)
export function aboutHtml(products = true) {
  const row = (href, ic, name, sub, c, under) => `<a class="pitem" href="${esc(href)}"${/^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : ''}${c ? ` style="--c:${c}"` : ''}>` +
    `<span class="pico">${icon(ic)}</span><span class="pname">${esc(name)}${under ? `<small>${esc(under)}</small>` : ''}</span>${sub ? `<span class="psub">${esc(sub)}</span>` : ''}</a>`;
  const prods = PLACES.flatMap((l) => productsOf(l).map((q) => [l, q]));
  return `<h2>${esc(ABOUT.name)}</h2><p class="ab-sub">${esc(ABOUT.sub)}</p><p class="ab-intro">${esc(ABOUT.intro)}</p>` +
    `<h3>${tr('Liên hệ')}</h3>` + ABOUT.links.map((k) => { const mail = k.email && k.email.join('@'); return mail ? row('mailto:' + mail, k.icon, k.name, mail) : row(safeUrl(k.url), k.icon, k.name); }).join('') +
    (products ? `<h3>${tr('Sản phẩm đang chạy ({0})', prods.length)}</h3>` + prods.map(([l, q]) => row(safeUrl(q.url), l.icon, q.name, EN ? '' : l.name, CATS[l.cat].color, EN && q.about)).join('') : '') +
    `<p class="credit">${esc(ABOUT.note)}</p>`;
}

export class UI {
  constructor() {
    this.h = {}; // các hàm xử lý do main.js gắn vào
    this.visits = {}; this.visitsSaved = true;   // thẻ cư dân, main.js gửi sang qua setVisits()
    if (EN) {   // bản tiếng Anh: dịch chữ có sẵn trong HTML, bỏ số công trình (chỉ nói số sản phẩm) và mọi lối vào bản tin (bản tin chỉ có tiếng Việt)
      translatePage(); const s = $('#stat-linked'); while (s.previousSibling) s.previousSibling.remove();
      $('#btn-tour').hidden = $('#key-b').hidden = true;
    }
    wireLangSwitch(); document.documentElement.classList.add('lang-ready');   // chữ đã đúng ngôn ngữ: ui.css cho hiện màn chờ
    for (const el of document.querySelectorAll('[data-icon]')) { el.innerHTML = icon(el.dataset.icon); el.classList.add('icw'); }
    this._buildTimeline(); this._buildWeather(); $('#about-body').innerHTML = aboutHtml(); this._wire();
    this._clock = { hh: '', mm: '', wx: '', phase: '', wind: '' };
  }
  on(name, fn) { this.h[name] = fn; }
  _call(name, ...a) { if (this.h[name]) this.h[name](...a); }

  // ---------- đang tải, mở đầu ----------
  loading(p, text) { $('#load-bar').style.width = Math.round(p * 100) + '%'; if (text && !this._pick) $('#load-text').textContent = tr(text); }   // đã chọn sớm thì giữ dòng "Dựng xong sẽ …"
  doneLoading() { const l = $('#loading'); l.classList.add('done'); setTimeout(() => { l.hidden = true; }, 700); }
  // màn chờ "Sắp lên sóng": người dẫn chương trình (about.js) và các sản phẩm (lots.js); mỗi sản phẩm là một nút bay thẳng tới công trình
  standby(time) {
    $('#sb-name').textContent = ABOUT.name; $('#sb-sub').textContent = ABOUT.sub; $('#sb-time').textContent = time;
    const cut = ABOUT.intro.indexOf('. ') + 1; $('#sb-intro').innerHTML = `${esc(ABOUT.intro.slice(0, cut))}<span>${esc(ABOUT.intro.slice(cut))}</span>`;   // điện thoại chỉ hiện câu đầu (ui.css)
    const rows = PLACES.filter((l) => l.click !== false).flatMap((l) => productsOf(l).map((q) => [l, q]));
    $('#sb-count').textContent = tr('TRONG SỐ NÀY · {0} SẢN PHẨM', rows.length);
    $('#sb-list').innerHTML = rows.map(([l, q]) => `<button type="button" class="sb-seg" data-go="${esc(l.id)}" style="--c:${CATS[l.cat].color}"><i aria-hidden="true"></i><b>${esc(q.name)}</b><span>${esc(EN ? q.about : l.name)}</span></button>`).join('');
    // người đã ghé từ lần trước: chào lại kèm số công trình đã ghé (lấy từ thẻ cư dân)
    const n = Object.keys(this.visits).length, back = $('#sb-back'); back.hidden = !n;
    if (n) back.innerHTML = `${icon('id-card')}<span>${tr('Chào mừng trở lại · bạn đã ghé {0}/{1} công trình', n, RESIDENT_LOTS.length)}</span>`;
  }
  standbyTime(time) { $('#sb-time').textContent = time; }
  // dựng xong: người xem đã bấm từ lúc đang dựng thì vào luôn theo lựa chọn đó, chưa bấm thì nút LÊN SÓNG sáng lên và được chọn sẵn
  standbyReady() { this._ready = true; $('#loading').classList.add('ready'); if (this._pick) this._call('onAir', this._pick.id); else $('#sb-go').focus(); }
  picked() { return !!this._pick; }   // main.js hỏi: người xem đã bấm trên màn chờ lúc đang dựng chưa
  // bấm LÊN SÓNG hay một sản phẩm khi thành phố còn đang dựng: ghi lại (lần bấm sau cùng được tính), nút đó sáng lên, dòng trạng thái báo sẽ làm gì
  _pickEarly(b) {
    this._pick = { id: b.dataset.go || null };
    for (const x of document.querySelectorAll('#loading [data-go]')) if (x === b) x.setAttribute('aria-pressed', 'true'); else x.removeAttribute('aria-pressed');
    $('#load-text').textContent = this._pick.id ? tr('Dựng xong sẽ bay tới {0}', b.querySelector('b').textContent) : tr('Dựng xong sẽ tự lên sóng');
  }
  intro(on) { $('#intro').hidden = !on; document.body.classList.toggle('intro', on); document.body.classList.remove('booting'); }

  // ---------- khung, nút ----------
  _wire() {
    $('#btn-places').addEventListener('click', () => this.togglePanel('places'));
    $('#btn-about').addEventListener('click', () => this.togglePanel('about'));
    $('#btn-resident').addEventListener('click', () => this.togglePanel('resident'));
    $('#btn-resident-m').addEventListener('click', () => this.togglePanel('resident'));
    // thẻ cư dân: bấm một ô dấu thì đóng thẻ rồi bay tới công trình đó; nút xoá phải bấm hai lần
    $('#resident').addEventListener('click', (e) => {
      const s = e.target.closest('[data-id]'); if (s) { this.togglePanel('resident', false); this._call('pick', s.dataset.id); return; }
      const c = e.target.closest('#rs-clear'); if (c) this._clearClick(c);
    });
    $('#btn-settings').addEventListener('click', () => this.togglePanel('settings'));
    $('#btn-tour').addEventListener('click', () => this._call('tour'));
    $('#btn-home').addEventListener('click', () => this._call('home'));
    $('#lt-prev').addEventListener('click', () => this._call('prev'));
    $('#lt-next').addEventListener('click', () => this._call('next'));
    $('#lt-closer').addEventListener('click', () => this._call('closer'));
    $('#lt-close').addEventListener('click', () => this._call('close'));
    $('#tr-prev').addEventListener('click', () => this._call('tourPrev'));
    $('#tr-next').addEventListener('click', () => this._call('tourNext'));
    $('#tr-play').addEventListener('click', () => this._call('tourPause'));
    $('#tr-stop').addEventListener('click', () => this._call('tourStop'));
    $('#intro-skip').addEventListener('click', () => this._call('skipIntro'));
    $('#loading').addEventListener('click', (e) => { const b = e.target.closest('button[data-go]'); if (!b) return; this._kb = e.detail === 0 && !!b.dataset.go; if (this._ready) this._call('onAir', b.dataset.go || null); else this._pickEarly(b); });
    $('#tl-play').addEventListener('click', () => this._call('timePlay'));
    $('#tl-live').addEventListener('click', () => this._call('live'));
    $('#tl-clock').addEventListener('click', () => this._call('live'));
    $('#btn-loc').addEventListener('click', () => this.togglePanel('wxpanel'));
    $('#btn-wx').addEventListener('click', () => this.togglePanel('wxpanel'));
    $('#btn-flyall').addEventListener('click', () => { this.togglePanel('places', false); this._call('flyAll'); });
    const range = $('#tl-range'), track = range.parentElement;
    range.addEventListener('input', () => this._call('timeScrub', Number(range.value) / 60));
    range.addEventListener('pointerdown', () => track.classList.add('active'));
    range.addEventListener('focus', () => track.classList.add('active'));
    range.addEventListener('blur', () => track.classList.remove('active'));
    window.addEventListener('pointerup', () => { if (document.activeElement !== range) track.classList.remove('active'); });
    for (const b of document.querySelectorAll('#q-seg button')) b.addEventListener('click', () => this._call('quality', b.dataset.q));
    $('#opt-labels').addEventListener('change', (e) => this._call('labels', e.target.checked));
    $('#opt-flash').addEventListener('change', (e) => this._call('flashes', e.target.checked));
    document.addEventListener('pointerdown', (e) => {   // bấm ra ngoài thì đóng bảng nổi
      for (const id of PANELS) { const p = $('#' + id); if (!p.hidden && !p.contains(e.target) && !this._btns(id).some((b) => b.contains(e.target))) this.togglePanel(id, false); }
    });
  }
  _btns(id) { return id === 'places' ? [$('#btn-places')] : id === 'about' ? [$('#btn-about')] : id === 'resident' ? [$('#btn-resident'), $('#btn-resident-m')] : id === 'settings' ? [$('#btn-settings')] : [$('#btn-loc'), $('#btn-wx')]; }
  togglePanel(id, force) {
    const p = $('#' + id), open = force ?? p.hidden;
    if (open) for (const o of PANELS) if (o !== id && !$('#' + o).hidden) this.togglePanel(o, false);
    if (open && id === 'wxpanel') {   // bảng thời tiết mở ngay dưới đồng hồ (điện thoại: dưới cột nút)
      const c = $('#clock'), anchor = c.getClientRects().length ? c : $('#btn-wx'); p.style.top = Math.round(anchor.getBoundingClientRect().bottom + 8) + 'px';
    }
    if (open && id === 'resident') this._renderResident();   // vẽ lại lúc mở để ngày giờ luôn mới
    p.hidden = !open; for (const b of this._btns(id)) b.setAttribute('aria-expanded', String(open));
    // con trỏ bàn phím vào lựa chọn đang dùng, rồi mục đang chọn, rồi mới tới nút đầu tiên (querySelector với danh sách bộ chọn chỉ lấy phần tử đứng đầu trang)
    if (open) { const first = ['button[aria-checked="true"]', 'button.sel', 'button, input, a[href]'].map((q) => p.querySelector(q)).find(Boolean); if (first) first.focus({ preventScroll: true }); }
  }
  closePanels() { for (const id of PANELS) this.togglePanel(id, false); }
  anyPanelOpen() { return PANELS.some((id) => !$('#' + id).hidden); }
  setStats(total, linked) {
    if (EN) { $('#stat-linked').textContent = linked; $('#places-count').textContent = tr('{0} sản phẩm', linked); return; }
    $('#stat-total').textContent = total; $('#stat-linked').textContent = linked; $('#places-count').textContent = `${total} công trình`;
  }

  // ---------- danh sách công trình ----------
  // bản tiếng Việt: mỗi công trình một dòng; bản tiếng Anh: mỗi sản phẩm một dòng kèm câu giới thiệu, vì người đọc cần biết sản phẩm là gì chứ không phải toà nhà
  buildPlaces(pickables, container = $('#places-body')) {
    container.innerHTML = '';
    for (const [k, c] of Object.entries(CATS)) {
      const items = pickables.filter((p) => p.lot.cat === k); if (!items.length) continue;
      const g = document.createElement('div'); g.className = 'pgroup'; g.style.setProperty('--c', c.color);
      g.innerHTML = `<h4><i></i>${esc(c.name)}</h4>`;
      for (const [p, q] of EN ? items.flatMap((p) => productsOf(p.lot).map((q) => [p, q])) : items.map((p) => [p])) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'pitem'; b.dataset.id = p.lot.id; b.style.setProperty('--c', c.color);
        const ps = productsOf(p.lot), badge = ps.length > 1 ? `${ps.length} sản phẩm` : ps.length ? ps[0].name : 'Chưa xây';
        b.innerHTML = `<span class="pico">${icon(p.lot.icon)}<span class="pvis">${icon('check')}<span class="vh">${tr('Đã ghé')}</span></span></span>` +
          (q ? `<span class="pname">${esc(q.name)}<small>${esc(q.about)}</small></span>` : `<span class="pname">${esc(p.lot.name)}</span><span class="pstate${ps.length ? ' on' : ''}">${esc(badge)}</span>`);
        b.classList.toggle('visited', !!this.visits[p.lot.id]);
        b.addEventListener('click', (e) => { this._kb = e.detail === 0; this._call('pick', p.lot.id); this.togglePanel('places', false); });
        g.appendChild(b);
      }
      container.appendChild(g);
    }
  }
  markListSelected(id) { for (const b of document.querySelectorAll('.pitem')) b.classList.toggle('sel', b.dataset.id === id); }

  // ---------- thẻ cư dân ----------
  // visits = { mã công trình: { first, last, n } } (lần đầu, lần gần nhất tính bằng mili giây, số lượt); saved = false khi trình duyệt chặn lưu
  setVisits(visits, saved = true) {
    this.visits = EN ? Object.fromEntries(RESIDENT_LOTS.filter((l) => visits[l.id]).map((l) => [l.id, visits[l.id]])) : visits; this.visitsSaved = saved;   // dấu của công trình không có trong bản tiếng Anh vẫn còn trong trình duyệt, chỉ không hiện
    for (const b of document.querySelectorAll('#places .pitem')) b.classList.toggle('visited', !!visits[b.dataset.id]);
    const p = $('#resident'); if (p.hidden) return;
    const had = p.contains(document.activeElement); this._renderResident();
    if (had && !p.contains(document.activeElement)) { const f = p.querySelector('button'); if (f) f.focus({ preventScroll: true }); }   // nút vừa bấm bị vẽ lại: giữ con trỏ bàn phím trong thẻ
  }
  _renderResident() {
    const v = this.visits, ids = Object.keys(v), n = ids.length, total = RESIDENT_LOTS.length, laps = ids.reduce((s, id) => s + v[id].n, 0);
    const meta = n ? tr('{0} lượt ghé · cấp ngày {1}', laps, dayOf(Math.min(...ids.map((id) => v[id].first)))) : tr('Chưa có dấu nào. Bấm vào một công trình để đóng dấu đầu tiên.');
    const cells = RESIDENT_LOTS.map((l) => { const s = v[l.id];
      const tip = s ? tr('{0}: đã ghé {1} lượt, lần đầu {2} ngày {3}, gần nhất {4} ngày {5}', l.name, s.n, timeOf(s.first), dayOf(s.first), timeOf(s.last), dayOf(s.last)) : tr('{0}: chưa ghé', l.name);
      return `<button type="button" class="rs-stamp${s ? ' on' : ''}" data-id="${esc(l.id)}" style="--c:${CATS[l.cat].color};--r:${tiltOf(l.id)}deg" title="${esc(tip)}">` +
        `<span class="rs-seal">${icon(l.icon)}</span><span class="rs-name">${esc(l.name)}</span><span class="rs-when">${s ? tr('{0} · {1} lượt', dayOf(s.last, true), s.n) : tr('Chưa ghé')}</span></button>`; }).join('');
    const note = tr(this.visitsSaved ? 'Thẻ chỉ lưu trong trình duyệt này của bạn, không gửi đi đâu.' : 'Trình duyệt đang chặn lưu dữ liệu, nên các dấu chỉ còn tới khi đóng trang.');
    $('#resident-body').innerHTML = `<div class="rs-card"><div class="rs-band">${icon('id-card')}<div><b>${tr('THẺ CƯ DÂN')}</b><small>THANH'S CITY</small></div></div>` +
      `<div class="rs-meta"><p class="rs-count">${n}/${total}<span>${tr('công trình đã ghé')}</span></p><div class="rs-bar"><i style="width:${(n / total * 100).toFixed(1)}%"></i></div><p>${esc(meta)}</p></div></div>` +
      `<h3>${tr('Dấu các công trình')}</h3><div class="rs-grid">${cells}</div>` +
      `<div class="rs-foot"><p class="credit">${esc(note)}</p>${n ? `<button type="button" id="rs-clear" class="pill small">${tr('Xoá lịch sử ghé thăm')}</button>` : ''}</div>`;
  }
  _clearClick(b) {
    if (b.classList.contains('armed')) { clearTimeout(this._clearT); this._call('clearVisits'); return; }
    b.classList.add('armed'); b.textContent = tr('Bấm lần nữa để xoá hết');
    clearTimeout(this._clearT); this._clearT = setTimeout(() => { b.classList.remove('armed'); b.textContent = tr('Xoá lịch sử ghé thăm'); }, 4000);
  }

  // ---------- nhãn nổi ----------
  // công trình có sản phẩm mang biển màu ghi tên sản phẩm, hiện ở mọi khoảng cách để người mới biết chỗ nào bấm vào là dùng được.
  // Nhiều sản phẩm thì biển thành một tập thẻ: ghi tên sản phẩm đầu, phía sau lộ mép thẻ (CSS); rê chuột vào (điện thoại: chạm lần đầu) thì xoè thành
  // cột thẻ, mỗi thẻ một sản phẩm kèm câu giới thiệu, bấm là mở sản phẩm ở tab mới; khi phát bản tin tới công trình đó thì tự xoè (tourFocus)
  buildMarkers(pickables) {
    const layer = $('#markers'); this._stacks = [];
    for (const p of pickables) {
      const ps = productsOf(p.lot), sign = ps.length > 0, stack = ps.length > 1, label = sign ? ps[0].name : p.lot.name;
      const el = document.createElement('div'); el.className = sign ? 'mk sign' : 'mk'; el.style.setProperty('--c', CATS[p.lot.cat].color);   // có class sign ngay để lần đo bề rộng đầu tiên đúng kiểu biển
      el.innerHTML = `<span class="mk-stem"></span><span class="mk-head" role="button" aria-label="${esc(p.lot.name)}">${sign ? '<span class="mk-arr l">‹</span>' : ''}<span class="mk-ico">${icon(p.lot.icon)}</span><span class="mk-name">${esc(label)}</span>${sign ? '<span class="mk-arr r">›</span>' : ''}</span>` +
        (stack ? `<div class="mk-fan" role="group" aria-label="${esc(tr('Sản phẩm ở {0}', p.lot.name))}">${ps.map((q, i) => `<a class="mk-card" href="${esc(safeUrl(q.url))}" target="_blank" rel="noopener" style="--i:${i}"><b>${esc(q.name)}</b>${q.about ? `<small>${esc(q.about)}</small>` : ''}</a>`).join('')}</div>` : '');
      const head = el.querySelector('.mk-head');
      p._mk = { x: 0, y: 0, cls: '', sign, stack: stack ? (ps.length > 2 ? 2 : 1) : 0, w: 0, hh: 0, fw: 0, fh: 0, pos: '', lift: 0, tight: false, open: false, closeT: 0, touch: false };
      head.addEventListener('pointerdown', (e) => { p._mk.touch = e.pointerType !== 'mouse'; });
      // tập thẻ trên điện thoại: chạm lần đầu chỉ xoè, chạm biển lần nữa mới chọn công trình như biển thường
      // chọn công trình thì tập thẻ gập lại: thẻ công trình ở đáy màn hình đã liệt kê đủ sản phẩm
      head.addEventListener('click', () => { if (stack && p._mk.touch && !p._mk.open) { this._stackOpen(p, true); return; } if (stack) this._stackOpen(p, false); this._call('pick', p.lot.id); });
      head.addEventListener('pointerenter', () => this._call('hover', p)); head.addEventListener('pointerleave', () => this._call('hover', null));
      if (stack) {
        // rời chuột khỏi cả biển lẫn cột thẻ thì 0,25 giây sau mới gập, đủ để di chuột từ biển sang cột
        for (const t of [head, el.querySelector('.mk-fan')]) {
          t.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this._stackOpen(p, true); });
          t.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(p._mk.closeT); p._mk.closeT = setTimeout(() => this._stackOpen(p, false), 250); } });
        }
        this._stacks.push(p);
      }
      layer.appendChild(el); p.el = el;
    }
    // chạm hoặc bấm ra ngoài thì gập mọi tập thẻ đang xoè (gắn một lần)
    if (!this._stackOut) {
      this._stackOut = (e) => { for (const p of this._stacks) if (p._mk.open && !p.el.contains(e.target)) this._stackOpen(p, false); };
      document.addEventListener('pointerdown', this._stackOut, true);
    }
  }
  // xoè (v = true) hoặc gập một tập thẻ; mỗi lúc chỉ xoè một tập. Người xem đã tự xoè thì tắt dòng hướng dẫn ("Bấm vào biển tên…"): đã biết cách dùng,
  // và dòng đó ở đáy màn hình có thể che cột thẻ đang xoè xuống
  _stackOpen(p, v) {
    clearTimeout(p._mk.closeT);
    if (v) { this.hint(false); for (const q of this._stacks) if (q !== p && q._mk.open) { clearTimeout(q._mk.closeT); q._mk.open = false; } }
    p._mk.open = v;
  }
  // khi phát bản tin hoặc bay qua tất cả: tới nơi thì tập thẻ của công trình đó tự xoè như dải tên trên truyền hình; null là gập
  tourFocus(p) { this._tourP = p && productsOf(p.lot).length > 1 ? p : null; }
  // v: Vector3 tạm để chiếu điểm 3D lên màn hình
  updateMarkers(pickables, camera, w, h, sel, hov, labelsOn, v) {
    // bề rộng biển (khi hiện đủ tên) đo lại khi đổi cỡ cửa sổ (cỡ chữ đổi theo màn hình), trên bản sao ẩn vì biển thật có thể đang thu gọn;
    // gắn hết bản sao rồi mới đo để trình duyệt chỉ dàn trang một lần
    if (this._signW !== w) {
      this._signW = w; const ps = pickables.filter((p) => p._mk.sign);
      const copies = ps.map((p) => { const c = p.el.cloneNode(true); c.className = 'mk sign'; c.style.visibility = 'hidden'; p.el.parentNode.appendChild(c); return c; });
      ps.forEach((p, i) => { const hd = copies[i].querySelector('.mk-head'), fan = copies[i].querySelector('.mk-fan'); p._mk.w = hd.offsetWidth; p._mk.hh = hd.offsetHeight;
        if (fan) { p._mk.fw = fan.offsetWidth; p._mk.fh = fan.offsetHeight; } });   // cột thẻ (tập thẻ): đo luôn để biết xoè lên hay xuống, dịch ngang bao nhiêu
      copies.forEach((c) => c.remove());
    }
    // khung giao diện (tên thành phố, hàng nút, đồng hồ, cột công cụ, bản đồ nhỏ, thanh thời gian, dòng hướng dẫn, thẻ công trình ở đáy): biển và cột thẻ
    // không nằm dưới chúng. Đo lại khi đổi cỡ cửa sổ, đổi trạng thái trang hay dòng hướng dẫn hiện, ẩn, và thêm 0,8 giây sau đó vì các khung trượt vào chỗ
    const uiKey = w + 'x' + h + document.body.className + $('#hint').hidden, now = performance.now();
    if (this._uiKey !== uiKey) { this._uiKey = uiKey; this._uiAt = now; }
    if (now - this._uiAt < 800 || !this._ui) this._ui = [...document.querySelectorAll('.ui, #hint, #lower')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }));
    for (const p of pickables) { v.copy(p.top).project(camera); p._mk.x = (v.x * 0.5 + 0.5) * w; p._mk.y = (-v.y * 0.5 + 0.5) * h; p._mk.z = v.z; p._mk.d = camera.position.distanceTo(p.top); }
    // biển xếp trước (biển đang ở thấp trước biển đang được nâng, để biển nào đang đứng yên thì giữ nguyên khi camera xoay), rồi nhãn đang chọn hoặc
    // đang rê chuột, rồi nhãn gần camera; nhãn xa hơn nếu đè lên nhãn khác thì chỉ còn biểu tượng, đè lên biển thì ẩn
    const order = pickables.slice().sort((a, b) => b._mk.sign - a._mk.sign || (b === sel || b === hov) - (a === sel || a === hov) || a._mk.lift - b._mk.lift || a._mk.d - b._mk.d), placed = [], signs = [];
    const hits = (list, r) => list.some((q) => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0);
    for (const p of order) {
      let { x } = p._mk; const { y, z, d, sign } = p._mk, focus = p === sel || p === hov;
      let off, compact = false, away = '', dx = 0;
      if (sign) {
        // biển: công trình ra ngoài mép trái, phải thì biển dạt vào mép kèm mũi tên chỉ hướng, nhưng chỉ khi chưa chọn công trình nào và biển ở khoảng giữa
        // màn hình (không chui dưới đồng hồ, thanh thời gian); luôn nằm gọn trong màn hình. Chạm biển khác thì nâng lên từng nấc 42px (tối đa 126);
        // đã nâng thì chỉ hạ khi nấc thấp hơn trống hẳn (cách biển khác 16px), để biển không lên xuống liên tục ở chỗ hai biển vừa chạm; CSS cho biển trượt
        const out = x < 0 || x > w;
        off = z > 1 || y > h + 20 || y < 64 || (!labelsOn && !focus) || (out && (!!sel || y < 120 || y > h - 140));
        if (!off) {
          if (out) { away = x < 0 ? ' away awayL' : ' away awayR'; x = x < 0 ? 0 : w; }
          const half = (p._mk.w + (away ? 14 : 0)) / 2;
          dx = Math.min(Math.max(x, half + 8), w - half - 8) - x;
          const ex = p._mk.stack * 5;   // tập thẻ: mép thẻ phía sau lộ lên trên, sang phải 5px mỗi lớp
          const box = (l, m) => ({ x0: x + dx - half - 5 - m, x1: x + dx + half + 5 + ex + m, y0: y - 58 - ex - l - m, y1: y - 18 - l + m });
          const was = p._mk.lift; let lift = 0;
          while (lift < 126 && hits(signs, box(lift, lift < was ? 16 : 0))) lift += 42;
          p._mk.lift = lift; p._mk.tight = hits(signs, box(lift, p._mk.tight ? 16 : 0));   // nâng hết cỡ mà vẫn chạm biển xếp trước; hết chạm cũng phải cách 16px mới tính là trống
          // chật như vậy, hoặc nằm dưới khung giao diện (tên thành phố, hàng nút, đồng hồ…): ẩn, mờ dần
          if (p._mk.tight || hits(this._ui, box(lift, 0))) off = true; else signs.push(box(lift, 0));
        }
      } else {
        // nhãn thường bị cắt ở mép màn hình thì ẩn đi (hoặc chỉ còn biểu tượng) cho gọn; nhãn đang chọn vẫn giữ
        off = z > 1 || y > h + 20 || (!labelsOn && !focus) || (focus ? x < -90 || x > w + 90 || y < -40 : y < 64 || x < 21 || x > w - 21);
        compact = d > 235 && !focus;
        if (!off) {
          let half = compact ? 17 : 22 + p.lot.name.length * 3.7;
          if (!focus && !compact && (x - half < 4 || x + half > w - 4)) { compact = true; half = 17; }
          const r = { x0: x - half, x1: x + half, y0: y - 58, y1: y - 22 };
          if (!focus && hits(placed, r)) { compact = true; r.x0 = x - 17; r.x1 = x + 17; }
          if (!focus && hits(signs, { x0: r.x0, x1: r.x1, y0: y - (compact ? 46 : 58), y1: y - 14 })) off = true;
          else placed.push(r);
        }
      }
      // tập thẻ đang xoè: thử bốn chỗ đặt cột thẻ theo thứ tự trên biển, dưới chân biển, bên phải, bên trái; chọn chỗ bị che ít nhất (phần ra ngoài
      // màn hình, phần nằm dưới khung giao diện: khung luôn nằm trên lớp biển nên sẽ che cột), bằng nhau thì giữ chỗ đứng trước. Chỗ đặt (--fl, --ft tính từ
      // chân biển) và hướng xếp thẻ chỉ đổi khi đang xoè, để lúc gập cột mờ đi tại chỗ chứ không nhảy về chỗ khác
      const open = !off && p._mk.stack > 0 && (p._mk.open || p === this._tourP);
      if (open) {
        const { fw, fh, hh } = p._mk, hx = x + dx, hw = (p._mk.w + (away ? 14 : 0)) / 2, top = y - 22 - p._mk.lift - hh;
        const cx = Math.min(Math.max(hx - fw / 2, 8), w - 8 - fw), sy = Math.min(Math.max(top + hh / 2 - fh / 2, 8), h - 8 - fh);
        const cand = [['up', cx, top - 2 - fh], ['down', cx, y + 6], ['right', hx + hw + p._mk.stack * 5 + 4, sy], ['left', hx - hw - 4 - fw, sy]];
        const lap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
        const cover = ([, l, t]) => fw * fh - lap(l, l + fw, 0, w) * lap(t, t + fh, 0, h) + this._ui.reduce((s, u) => s + lap(l, l + fw, u.x0, u.x1) * lap(t, t + fh, u.y0, u.y1), 0);
        let best = cand[0], bc = cover(best);
        for (const c of cand.slice(1)) { const cc = cover(c); if (cc < bc - 1) { best = c; bc = cc; } }   // hơn kém dưới 1px² (sai số làm tròn) coi như bằng
        p._mk.dir = best[0]; p._mk.fl = best[1] - x; p._mk.ft = best[2] - y;
      }
      const cls = 'mk' + (sign ? ' sign' : '') + (p._mk.stack ? ' stack f-' + (p._mk.dir || 'up') + (p._mk.stack > 1 ? ' stack3' : '') : '') + away + (off ? ' off' : '') + (compact ? ' compact' : '') +
        (open ? ' open' : '') + (p === sel ? ' sel' : '') + (p === hov ? ' hot' : '');
      if (p._mk.cls !== cls) { p.el.className = cls; p._mk.cls = cls; }
      if (!off) {
        p.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; p.el.style.zIndex = String((sign ? 200000 : 100000) + (open ? 60000 : focus ? 50000 : 0) - Math.round(d * 10));
        const pos = sign ? `${dx.toFixed(1)}|${p._mk.lift}` : ''; if (p._mk.pos !== pos) { p._mk.pos = pos; p.el.style.setProperty('--dx', dx.toFixed(1) + 'px'); p.el.style.setProperty('--lift', p._mk.lift + 'px'); }
        if (open) { const fp = `${p._mk.fl.toFixed(1)}|${p._mk.ft.toFixed(1)}`; if (p._mk.fp !== fp) { p._mk.fp = fp; p.el.style.setProperty('--fl', p._mk.fl.toFixed(1) + 'px'); p.el.style.setProperty('--ft', p._mk.ft.toFixed(1) + 'px'); } }
      }
    }
  }

  // ---------- bản đồ thu nhỏ ----------
  // cfg: { bounds, shoreZ, river, roads, track, lots: [{ id, x, z, color }] }
  initMinimap(cfg) {
    this.mm = cfg; const cv = $('#mm'), dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, Hh = cv.clientHeight;
    if (!W || !Hh) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
    const b = cfg.bounds, s = Math.min(W / (b.x1 - b.x0), Hh / (b.z1 - b.z0)), ox = (W - (b.x1 - b.x0) * s) / 2, oy = (Hh - (b.z1 - b.z0) * s) / 2;
    this.mmT = { dpr, s, ox, oy, W, Hh, to: (x, z) => [ox + (x - b.x0) * s, oy + (z - b.z0) * s], from: (px, py) => [b.x0 + (px - ox) / s, b.z0 + (py - oy) / s] };
    const base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height; const g = base.getContext('2d'); g.scale(dpr, dpr);
    const to = this.mmT.to;
    g.fillStyle = '#123B58'; g.fillRect(0, 0, W, Hh);
    g.beginPath(); let [px, py] = to(b.x0 - 5, b.z0 - 5); g.moveTo(px, py); [px, py] = to(b.x1 + 5, b.z0 - 5); g.lineTo(px, py);
    for (let x = b.x1 + 5; x >= b.x0 - 5; x -= 1.5) { [px, py] = to(x, cfg.shoreZ(x)); g.lineTo(px, py); }
    g.closePath(); g.fillStyle = '#28432F'; g.fill();
    // chân núi phía bắc: tối dần về phía mép bản đồ
    const [, my] = to(0, cfg.mountainZ ?? -46), [, ty] = to(0, b.z0 - 5); if (my > ty) { const mg = g.createLinearGradient(0, ty, 0, my); mg.addColorStop(0, 'rgba(18, 28, 22, 0.85)'); mg.addColorStop(1, 'rgba(18, 28, 22, 0)'); g.fillStyle = mg; g.fillRect(0, ty, W, my - ty); }
    // đảo: vòng cát, giữa xanh
    for (const il of cfg.islands || []) { const [a, c] = to(il.x, il.z), r = Math.max(1.2, il.r * s); g.beginPath(); g.arc(a, c, r, 0, Math.PI * 2); g.fillStyle = '#C9B98A'; g.fill(); g.beginPath(); g.arc(a, c, r * 0.68, 0, Math.PI * 2); g.fillStyle = '#4C7A3E'; g.fill(); }
    const line = (pts, width, color, dash) => { g.beginPath(); pts.forEach(([x, z], i) => { const [a, c] = to(x, z); if (i) g.lineTo(a, c); else g.moveTo(a, c); }); g.lineWidth = width; g.strokeStyle = color; g.setLineDash(dash || []); g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); g.setLineDash([]); };
    line(cfg.river, Math.max(2, 3.6 * s), '#3C8FC4');
    for (const r of cfg.roads) line(r.pts, r.kind === 'street' ? 1.2 : 1.8, r.kind === 'street' ? 'rgba(214, 204, 184, 0.55)' : 'rgba(232, 222, 198, 0.8)');
    line(cfg.track, 1.4, 'rgba(160, 150, 136, 0.8)', [3, 2]);
    this.mmBase = base;
    if (!this._mmWired) {
      this._mmWired = true;
      cv.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(), [x, z] = this.mmT.from(e.clientX - r.left, e.clientY - r.top); this._call('mapPick', x, z); });
    }
  }
  // view: các điểm trên mặt đất của 4 góc màn hình (vùng đang nhìn thấy)
  drawMinimap(view, target, selId) {
    if (!this.mmBase) return;
    const cv = $('#mm'), g = cv.getContext('2d'), { dpr, to, W, Hh } = this.mmT;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.mmBase, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.save(); g.beginPath(); g.rect(0, 0, W, Hh); g.clip();
    g.beginPath(); view.forEach(([x, z], i) => { const [a, c] = to(x, z); if (i) g.lineTo(a, c); else g.moveTo(a, c); }); g.closePath();
    g.fillStyle = 'rgba(255, 255, 255, 0.12)'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(255, 255, 255, 0.75)'; g.stroke();
    for (const l of this.mm.lots) {
      const [a, c] = to(l.x, l.z), sel = l.id === selId;
      g.beginPath(); g.arc(a, c, sel ? 5.2 : 3.4, 0, Math.PI * 2); g.fillStyle = l.color; g.fill(); g.lineWidth = sel ? 2 : 1; g.strokeStyle = '#fff'; g.stroke();
    }
    const [tx, tz] = to(target.x, target.z); g.strokeStyle = '#FFC65A'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tx - 5, tz); g.lineTo(tx + 5, tz); g.moveTo(tx, tz - 5); g.lineTo(tx, tz + 5); g.stroke();
    g.restore();
  }

  // ---------- dải tên công trình ----------
  showPlace(p, { index, total, tour = false, tourLabel = '' }) {
    const L = $('#lower'), c = p ? CATS[p.lot.cat] : null, color = c ? c.color : '#3DD6C6', prods = p ? productsOf(p.lot) : [];
    // bản tiếng Việt: thẻ nói về công trình; bản tiếng Anh: thẻ nói về sản phẩm (tên, câu giới thiệu), tên công trình lên dòng nhỏ phía trên, số thứ tự chỉ hiện khi đang bay qua tất cả
    const [top, name, desc] = !p ? [] : !EN ? [c.name, p.lot.name, p.lot.desc] : [p.lot.name, prods.map((q) => q.name).join(', '), prods.length > 1 ? prods.map((q) => `${q.name}: ${q.about}.`).join(' ') : prods[0].about];
    L.style.setProperty('--c', color); L.style.setProperty('--ct', tint(color));
    $('#lt-cat').innerHTML = p ? `${icon(p.lot.icon)}<span>${esc(top)}</span>` : `${icon('radio')}<span>${esc(tourLabel || 'Bản tin')}</span>`;
    $('#lt-idx').textContent = total && (tour || !EN) ? `${String(index).padStart(2, '0')} / ${String(total).padStart(2, '0')}` : '';
    $('#lt-name').textContent = p ? name : (tour.title || '');
    $('#lt-desc').textContent = p ? desc : (tour.desc || '');
    // sản phẩm: tối đa 3 nút "Mở …", còn nhiều hơn thì nút "+N sản phẩm" mở rộng ngay trong thẻ (để thẻ không quá cao trên điện thoại)
    const slot = $('#lt-slot'), SHOW = 3;
    slot.hidden = !p; slot.className = prods.length ? 'slot has' : 'slot';
    if (prods.length) {
      // câu giới thiệu (about): một sản phẩm thì hiện cạnh nút (bản tiếng Anh đã có ở phần mô tả), nhiều sản phẩm thì hiện khi rê chuột lên từng nút
      slot.innerHTML = prods.map((q, i) => `<a href="${esc(safeUrl(q.url))}" target="_blank" rel="noopener"${q.about && prods.length > 1 ? ` title="${esc(q.about)}"` : ''}${i >= SHOW ? ' data-more hidden' : ''}>${icon('square-play')}${esc(tr('Mở {0}', q.name))}</a>`).join('') +
        (!EN && prods.length === 1 && prods[0].about ? `<span class="what">${esc(prods[0].about)}</span>` : '') +
        (prods.length > SHOW ? `<button type="button" class="slot-more" aria-expanded="false" aria-controls="lt-slot">${tr('+{0} sản phẩm', prods.length - SHOW)}</button>` : '');
      const more = slot.querySelector('.slot-more');
      if (more) more.addEventListener('click', () => { const open = more.getAttribute('aria-expanded') !== 'true';
        for (const a of slot.querySelectorAll('a[data-more]')) a.hidden = !open;
        more.setAttribute('aria-expanded', String(open)); more.textContent = open ? tr('Thu gọn') : tr('+{0} sản phẩm', prods.length - SHOW); });
    } else slot.innerHTML = `${icon('info')}<span><b>Chưa xây.</b> Chỗ này dành cho một sản phẩm sau này.</span>`;
    const touring = !!tour; L.classList.toggle('touring', touring); $('#lt-nav').hidden = touring; $('#lt-tour').hidden = !touring;
    L.hidden = false; L.classList.remove('show'); void L.offsetWidth; L.classList.add('show');
    document.body.classList.add('has-lower'); this._uiKey = '';   // thẻ đổi chiều cao: nhãn nổi đo lại các khung giao diện
    // chọn bằng bàn phím (màn chờ, danh sách): đưa con trỏ tới thẳng nút "Mở …", khỏi phải Tab qua hết các nút khác
    if (this._kb) { this._kb = false; const a = slot.querySelector('a'); if (a) a.focus({ preventScroll: true }); }
  }
  hidePlace() { $('#lower').hidden = true; document.body.classList.remove('has-lower'); this._uiKey = ''; }
  // thẻ của bản tin: nhãn, tiêu đề, mô tả, và một trong: dự báo các ngày tới, công trình liên quan, ghi chú nội dung mẫu, các số khác để chọn
  showCard(c) {
    const L = $('#lower'), color = c.color || '#3DD6C6';
    L.style.setProperty('--c', color); L.style.setProperty('--ct', tint(color));
    const cat = $('#lt-cat'); cat.innerHTML = icon(c.icon || 'newspaper'); const lab = document.createElement('span'); lab.textContent = c.label || 'Bản tin'; cat.appendChild(lab);
    $('#lt-idx').textContent = c.idx || ''; $('#lt-name').textContent = c.title || ''; $('#lt-desc').textContent = c.desc || '';
    const slot = $('#lt-slot'); slot.className = 'lt-extra'; slot.textContent = '';
    if (c.days && c.days.length) { const row = document.createElement('div'); row.className = 'lt-days'; c.days.forEach((d, i) => row.appendChild(dayCell(d, i))); slot.appendChild(row); }
    if (c.place) slot.appendChild(chip('map-pin', 'Tại ', c.place));
    if (c.sample) slot.appendChild(chip('info', 'Nội dung mẫu, sửa trong ', 'news/today.json'));
    if (c.issues && c.issues.length) slot.appendChild(this._issueRow(c.issues));
    slot.hidden = !slot.childNodes.length;
    const touring = !!c.tour; L.classList.toggle('touring', touring); $('#lt-nav').hidden = touring; $('#lt-tour').hidden = !touring;
    L.hidden = false; L.classList.remove('show'); void L.offsetWidth; L.classList.add('show');
    document.body.classList.add('has-lower'); this._uiKey = '';   // thẻ đổi chiều cao: nhãn nổi đo lại các khung giao diện
  }
  // các số bản tin khác: hiện 4 số, còn lại gói trong nút "+N số" (mở hết thì cuộn trong khung, để thẻ không quá cao trên điện thoại)
  _issueRow(list) {
    const SHOW = 4, row = document.createElement('div'); row.className = 'lt-issues'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Các số bản tin khác');
    row.innerHTML = '<span>Xem số khác:</span>' + list.map((n, i) => `<button type="button" data-issue="${esc(n.date)}"${i >= SHOW ? ' hidden' : ''}>${esc(n.text)}</button>`).join('') +
      (list.length > SHOW ? `<button type="button" class="more">+${list.length - SHOW} số</button>` : '');
    row.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.issue) { this._call('issue', b.dataset.issue); $('#tr-play').focus({ preventScroll: true }); return; }   // nút vừa bấm mất theo thẻ cũ: đưa con trỏ bàn phím về nút tạm dừng
      const first = row.querySelector('button[hidden]'); for (const x of row.querySelectorAll('button[hidden]')) x.hidden = false;
      b.remove(); row.classList.add('all'); first.focus({ preventScroll: true }); this._uiKey = ''; this._call('issuesMore');
    });
    return row;
  }
  tourProgress(f) { $('#lt-prog').style.width = (Math.max(0, Math.min(1, f)) * 100).toFixed(1) + '%'; }
  tourPaused(paused) { const b = $('#tr-play'); b.innerHTML = icon(paused ? 'play' : 'pause'); b.setAttribute('aria-label', tr(paused ? 'Tiếp tục' : 'Tạm dừng')); }
  tourButton(live) { const b = $('#btn-tour'); b.classList.toggle('live', live); b.innerHTML = `${icon(live ? 'radio' : 'play')}<span>${live ? 'Đang phát<span class="wide"> bản tin</span>' : 'Phát bản tin'}</span>`; document.body.classList.toggle('touring', live); }

  // ---------- đồng hồ, thời tiết ----------
  // d: { hour, label, icon, temp (số hoặc null), phase, wind, night, loc }
  setClock(d) {
    const [hh, mm] = hhmm(d.hour), c = this._clock, wx = d.label + '|' + d.icon, tp = typeof d.temp === 'number' ? Math.round(d.temp) + DEG : '';
    if (c.hh !== hh || c.mm !== mm) { $('#clock-hh').textContent = hh; $('#clock-mm').textContent = mm; $('#tl-clock-time').textContent = `${hh}:${mm}`; c.hh = hh; c.mm = mm; }
    if (c.wx !== wx) { $('#wx-label').textContent = d.label; $('#wx-icon').innerHTML = icon(d.icon); $('#tl-clock-icon').innerHTML = icon(d.icon); c.wx = wx; }
    if (c.temp !== tp) { const e = $('#wx-temp'); e.textContent = tp; e.hidden = !tp; c.temp = tp; }
    if (c.phase !== d.phase) { $('#phase').textContent = d.phase; c.phase = d.phase; }
    if (c.wind !== d.wind) { $('#wind-label').textContent = d.wind; c.wind = d.wind; }
    if (c.loc !== d.loc) { $('#loc-name').textContent = d.loc; c.loc = d.loc; }
    if (c.night !== d.night) { this._chipsNight(d.night); c.night = d.night; }
  }
  setLive(on) {
    document.body.classList.toggle('live', on);
    $('#tl-live').setAttribute('aria-pressed', String(on)); $('#tl-live-text').textContent = tr(on ? 'Trực tiếp' : 'Về trực tiếp');
    $('#tl-live').title = tr(on ? 'Đang xem giờ và thời tiết thật' : 'Về giờ và thời tiết thật (L)');
    $('#mode-text').textContent = tr(on ? 'Trực tiếp' : 'Mô phỏng'); $('#tl-clock').setAttribute('aria-label', tr(on ? 'Đang trực tiếp' : 'Về trực tiếp'));
  }
  setSunTimes(rise, set) {
    for (const [sel, h, txt] of [['.tl-sun.rise', rise, 'Mặt trời mọc'], ['.tl-sun.set', set, 'Mặt trời lặn']]) {
      const e = document.querySelector(sel); if (!e) continue; const [hh, mm] = hhmm(h, true); e.style.left = (h / 24 * 100).toFixed(2) + '%'; e.title = `${tr(txt)} ${hh}:${mm}`;
    }
  }
  setSkyBand(stops) { $('#tl-band').style.background = `linear-gradient(90deg, ${stops.map(([o, c]) => `${c} ${(o * 100).toFixed(1)}%`).join(', ')})`; }
  // ---------- bảng thời tiết và địa điểm ----------
  buildLocations(locs, cur) {
    const list = $('#loc-list'); list.textContent = '';
    for (const l of locs) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.loc = l.id; b.textContent = l.name; b.addEventListener('click', () => this._call('loc', l.id)); list.appendChild(b); }
    this.markLocation(cur);
  }
  markLocation(id) { for (const b of document.querySelectorAll('#loc-list button')) { const on = b.dataset.loc === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } }
  renderWeather({ wx, status, loc }) {
    this.markLocation(loc.id);
    const st = $('#wx-status'), msg = { loading: tr('Đang lấy thời tiết ở {0}…', loc.name), ok: tr('Trực tiếp ở {0}, số liệu lúc {1}', loc.name, wx ? wx.time.slice(11, 16) : ''),
      stale: tr('Chưa cập nhật được. Đang hiện số liệu lúc {0}.', wx ? wx.time.slice(11, 16) : ''), error: tr('Không lấy được thời tiết thật. Kiểm tra kết nối mạng; trang xem trước trên claude.ai cũng chặn việc này.') }[status] || '';
    st.classList.toggle('err', status === 'error' || status === 'stale'); st.innerHTML = icon(status === 'error' || status === 'stale' ? 'circle-alert' : 'radio'); const sp = document.createElement('span'); sp.textContent = msg; st.appendChild(sp);
    const now = $('#wx-now'), days = $('#wx-days'); now.textContent = ''; days.textContent = '';
    if (!wx) return;
    const d = describe(wx.code), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    now.appendChild(el('div', 'big', Math.round(wx.temp) + DEG));
    const cond = el('div', 'cond'); cond.innerHTML = icon(d.icon); cond.appendChild(el('span', '', d.label)); now.appendChild(cond);
    now.appendChild(el('div', 'feel', wx.feels !== null ? tr('Cảm giác như {0}°', Math.round(wx.feels)) : ''));
    const facts = el('div', 'wx-facts');
    for (const [k, v] of [[tr('Độ ẩm'), wx.humidity !== null ? `${Math.round(wx.humidity)}%` : tr('Không rõ')], [tr('Gió'), `${Math.round(wx.windKmh)} km/h ${compass(wx.windDir)}`], [tr('Mưa'), `${wx.precip.toFixed(1)} mm`]]) { const f = el('div', '', k); f.appendChild(el('b', '', v)); facts.appendChild(f); }
    now.appendChild(facts);
    wx.days.forEach((dd, i) => days.appendChild(dayCell(dd, i)));
  }
  _chipsNight(isNight) {   // ban đêm: chip "Nắng" thành "Trời quang", biểu tượng mặt trời thành mặt trăng
    for (const b of document.querySelectorAll('#wx-seg button')) {
      const k = b.dataset.w, P = PRESETS[k], label = isNight ? P.night : P.label;
      b.innerHTML = `${icon(isNight ? P.iconNight : P.icon)}<span class="lbl">${label}</span>`; b.setAttribute('aria-label', label); b.title = `${label} (${ORDER.indexOf(k) + 1})`;
    }
  }
  _buildTimeline() {
    const stops = skyGradientStops().map(([o, c]) => `${c} ${(o * 100).toFixed(1)}%`).join(', ');
    $('#tl-band').style.background = `linear-gradient(90deg, ${stops})`;
    let html = '';
    for (let hr = 0; hr <= 24; hr += 1) { const pct = (hr / 24 * 100).toFixed(3); html += `<i style="left:${pct}%"></i>`; if (hr % 3 === 0) html += `<span style="left:${pct}%">${String(hr).padStart(2, '0')}</span>`; }
    $('#tl-ticks').innerHTML = html;
  }
  setTimeline(hour, playing) {
    const r = $('#tl-range'), m = Math.round(hour * 60 / 5) * 5 % 1440;
    if (document.activeElement !== r || playing) r.value = String(m);
    const [hh, mm] = hhmm(hour); const txt = `${hh}:${mm}`;
    r.setAttribute('aria-valuetext', txt); const b = $('#tl-bubble'); if (b.textContent !== txt) b.textContent = txt;
    b.parentElement.style.setProperty('--p', (m / 1435).toFixed(4));
  }
  setPlaying(on) { const b = $('#tl-play'); b.innerHTML = icon(on ? 'pause' : 'play'); b.setAttribute('aria-label', tr(on ? 'Dừng thời gian' : 'Chạy thời gian')); }
  _buildWeather() {
    const seg = $('#wx-seg');
    for (const [i, k] of ORDER.entries()) {
      const P = PRESETS[k], b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.w = k; b.title = `${P.label} (${i + 1})`;
      b.setAttribute('aria-label', P.label); b.innerHTML = `${icon(P.icon)}<span class="lbl">${P.label}</span>`;
      b.addEventListener('click', () => this._call('weather', k)); seg.appendChild(b);
    }
    seg.addEventListener('keydown', (e) => {   // mũi tên trái phải đổi lựa chọn như một nhóm radio
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); e.stopPropagation();
      const on = seg.querySelector('[aria-checked="true"]'), cur = on ? ORDER.indexOf(on.dataset.w) : (e.key === 'ArrowRight' ? -1 : 0), nx = ORDER[(cur + (e.key === 'ArrowRight' ? 1 : ORDER.length - 1)) % ORDER.length];
      this._call('weather', nx); seg.querySelector(`[data-w="${nx}"]`).focus();
    });
  }
  // k = null: đang trực tiếp, không chọn kiểu mô phỏng nào
  setWeather(k) { document.querySelectorAll('#wx-seg button').forEach((b, i) => { const on = b.dataset.w === k; b.setAttribute('aria-checked', String(on)); b.tabIndex = on || (!k && i === 0) ? 0 : -1; }); }
  setQuality(mode, active, label, scale = 1) {
    for (const b of document.querySelectorAll('#q-seg button')) b.setAttribute('aria-checked', String(b.dataset.q === mode));
    const res = scale < 1 ? tr(', độ phân giải {0}%', Math.round(scale * 100)) : ''; label = tr(label);
    $('#q-note').textContent = mode === 'auto' ? tr('Đang dùng mức {0}{1}. Tự hạ khi máy chạy không mượt.', label.toLowerCase(), res) : tr('Đang dùng mức {0}.', label.toLowerCase());
  }
  setFlashOption(enabled, forcedOff) { const i = $('#opt-flash'); i.checked = enabled; i.disabled = forcedOff; $('#flash-note').hidden = !forcedOff; }

  // ---------- thông báo, gợi ý ----------
  toast(text, ms = 2600) { const t = $('#toast'); t.textContent = tr(text); t.hidden = false; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; clearTimeout(this._tt); this._tt = setTimeout(() => { t.hidden = true; }, ms); }
  hint(on) { $('#hint').hidden = !on; }
}
