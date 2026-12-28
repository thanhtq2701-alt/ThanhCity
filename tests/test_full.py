# Kiểm thử chức năng toàn diện cho Thanh's City (headless Chrome + SwiftShader).
# Thời tiết thật được giả lập bằng tests/fixtures/openmeteo_hanoi.json (số liệu GIẢ, chỉ để kiểm thử), không gọi mạng thật.
import sys, time, json, datetime, functools, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright
import os
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(parents=True, exist_ok=True)
CHROME = os.environ.get('CHROME') or None   # để trống: dùng Chromium của Playwright
URL = (ROOT / 'dist' / 'index.html').as_uri()
print = functools.partial(print, flush=True)
FIX = open(ROOT / 'tests' / 'fixtures' / 'openmeteo_hanoi.json', encoding='utf-8').read()
# GPU=1: vẽ bằng card đồ hoạ thật của máy (nhanh hơn nhiều).
# Mặc định vẫn vẽ bằng CPU (SwiftShader) như cũ, để máy nào cũng cho cùng kết quả.
ARGS = ['--no-sandbox', '--ignore-gpu-blocklist'] + (['--use-angle=d3d11'] if os.environ.get('GPU') else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
NEWS = json.load(open(ROOT / 'news' / 'today.json', encoding='utf-8'))
R = []
def check(name, ok, info=''):
    R.append((name, bool(ok), info)); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{info}]' if info else ''))
IGNORE = ('GPU stall', 'parallel_shader', 'Failed to load resource')
def errs_of(logs): return [l for l in logs if (l.startswith('error') or l.startswith('PAGEERROR')) and not any(k in l for k in IGNORE)]
def wait_still(pg, ms=300000): pg.wait_for_function('!__city.rig.flying && !__city.rig.zoom', timeout=ms)
# Đợi tới khi điều kiện đúng (tối đa ms). Hết giờ thì thôi, để câu check phía sau tự báo FAIL.
# Lý do: đồng hồ, nhãn thời tiết chỉ cập nhật khi vẽ xong một khung hình; máy vẽ bằng CPU có thể mất vài giây mỗi khung.
def settle(pg, js, ms=10000):
    try: pg.wait_for_function(js, timeout=ms, polling=100)
    except Exception: pass
OVERLAP_JS = """async () => {
  // chờ các hiệu ứng trượt vào chạy xong rồi mới đo (bỏ qua hiệu ứng lặp vô hạn)
  await Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})));
  const ids = ['brand', 'btn-places', 'btn-tour', 'btn-about', 'btn-resident', 'clock', 'btn-home', 'btn-settings', 'btn-wx', 'btn-resident-m', 'timeline', 'minimap', 'lower'];
  const vis = (e) => e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const R = ids.map((id) => [id, document.getElementById(id)]).filter(([, e]) => vis(e)).map(([id, e]) => [id, e.getBoundingClientRect()]);
  const bad = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const [a, ra] = R[i], [b, rb] = R[j];
    if (ra.left < rb.right - 1 && ra.right > rb.left + 1 && ra.top < rb.bottom - 1 && ra.bottom > rb.top + 1) bad.push(a + ' x ' + b);
  }
  for (const [id, r] of R) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(id + ' ra ngoài màn hình');
  return bad; }"""
# số công trình có tâm nằm trong vùng nhìn rõ: giữa thanh nút trên cùng và thanh thời gian, cách mép trái phải 8px
SEEN_JS = """(() => { const cam = __city.camera; cam.updateMatrixWorld(); const top = document.getElementById('actions').getBoundingClientRect().bottom,
  bot = document.getElementById('timeline').getBoundingClientRect().top;
  return __city.pickables.filter((p) => { const v = p.center.clone().project(cam), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
    return v.z < 1 && x > 8 && x < innerWidth - 8 && y > top && y < bot; }).length; })()"""
# góc máy từng công trình: phần hộp bấm nằm lọt giữa thanh nút trên cùng và thẻ thông tin, [trung bình, thấp nhất] trên 29 công trình
# (rig.update(0) chạy đúng bước giữ camera trong vùng như khung hình kế tiếp; offsetTop không bị hiệu ứng trượt vào của thẻ làm lệch)
FIT_JS = """() => { const c = __city, low = document.getElementById('lower'), top = document.getElementById('actions').getBoundingClientRect().bottom, r = [];
  for (const p of c.pickables) { c.view(p.lot.id); c.rig.update(0); c.camera.updateMatrixWorld(); const h = p.hit, bot = low.offsetTop; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) for (const sz of [-0.5, 0.5]) { const v = h.position.clone().add(h.scale.clone().multiply({ x: sx, y: sy, z: sz })).project(c.camera);
      const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    r.push(Math.max(0, Math.min(x1, innerWidth) - Math.max(x0, 0)) * Math.max(0, Math.min(y1, bot) - Math.max(y0, top)) / ((x1 - x0) * (y1 - y0))); }
  c.view(null); return [+(r.reduce((a, b) => a + b, 0) / r.length).toFixed(3), +Math.min(...r).toFixed(3)]; }"""
# số lần vẽ trong một khung (kể cả lượt vẽ bóng) ở toàn cảnh, mô phỏng 15:30 trời nắng: con số cố định với cùng cỡ cửa sổ và mức chất lượng
# (thêm công trình thì số này tăng: đo lại rồi nâng ngưỡng ở bài D13)
DRAWS_JS = """() => new Promise((res) => { const c = __city, r = c.renderer; c.toSim(); c.setHour(15.5); c.setWeather('clear', true); c.view(null);
  requestAnimationFrame(() => requestAnimationFrame(() => { const orig = r.renderBufferDirect; let n = 0, on = false;
    r.renderBufferDirect = function () { if (on) n++; return orig.apply(this, arguments); };
    requestAnimationFrame(() => { on = true; requestAnimationFrame(() => { on = false; r.renderBufferDirect = orig; res(n); }); }); })); })"""
# biển tên sản phẩm trên bản đồ: [số biển, số công trình có sản phẩm, tên trên biển đúng tên sản phẩm đầu tiên, các biển đang ẩn, đang chỉ còn biểu tượng,
#   ra ngoài màn hình, các cặp đè nhau, số biển đang dạt vào mép]; đợi hai khung hình để nhãn đã được xếp lại theo góc máy hiện tại
SIGNS_JS = """() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => {
  const els = [...document.querySelectorAll('#markers .mk.sign')], lots = __city.pickables.filter((p) => (p.lot.products || []).length);
  const names = lots.every((p) => p.el.classList.contains('sign') && p.el.querySelector('.mk-name').textContent.startsWith(p.lot.products[0].name));
  const on = els.filter((e) => !e.classList.contains('off')), R = on.map((e) => [e.querySelector('.mk-name').textContent, e.querySelector('.mk-head').getBoundingClientRect()]);
  const pairs = []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i][1], b = R[j][1]; if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) pairs.push(R[i][0] + ' x ' + R[j][0]); }
  res([els.length, lots.length, names, els.filter((e) => e.classList.contains('off')).map((e) => e.textContent), els.filter((e) => e.classList.contains('compact')).length,
    R.filter(([, r]) => r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight).map(([n]) => n), pairs, on.filter((e) => e.classList.contains('away')).length]); })))"""
def newpage(b, url, weather='ok', **kw):
    ctx = b.new_context(**kw); pg = ctx.new_page(); logs = []; calls = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}')); pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
    state = {'mode': weather}
    def handle(route):
        calls.append(route.request.url)
        if state['mode'] == 'ok': route.fulfill(status=200, body=FIX, headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'})
        else: route.abort()
    pg.route('https://api.open-meteo.com/**', handle)
    pg.goto(url); pg.wait_for_function('window.__city !== undefined', timeout=180000)
    return pg, logs, calls, state
def vn_hour():
    t = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7); return t.hour + t.minute / 60 + t.second / 3600
part = sys.argv[1] if len(sys.argv) > 1 else 'all'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=ARGS)
    if part in ('all', 'A'):
        # ---------- A: mở đầu, danh sách, 29 thẻ, phím tắt, giờ, thời tiết, cài đặt, giới thiệu, bản đồ nhỏ, thu phóng ----------
        pg, logs, calls, wst = newpage(b, URL + '?q=low', viewport={'width': 1280, 'height': 800})
        # màn chờ "Sắp lên sóng": tải xong thì nút LÊN SÓNG sáng và nhận con trỏ bàn phím; đoạn mở đầu chỉ chạy sau khi bấm
        sb = pg.evaluate("[!document.getElementById('loading').classList.contains('done'), document.getElementById('sb-go').disabled, document.activeElement && document.activeElement.id, document.querySelectorAll('#sb-list .sb-seg').length, document.getElementById('sb-name').textContent.trim() !== '', document.body.classList.contains('intro')]")
        nprod = pg.evaluate("+document.getElementById('stat-linked').textContent")
        check('A0 màn chờ: còn hiện sau khi tải, nút LÊN SÓNG sáng và được chọn sẵn, đủ sản phẩm, có tên người dẫn, chưa chạy mở đầu', sb == [True, False, 'sb-go', nprod, True, False], f'{sb} / {nprod} sản phẩm')
        # HTML gốc (Google, ảnh xem trước Zalo/Messenger đọc phần này, trước khi JavaScript chạy): số khớp với trang đang chạy, mô tả nhắc đủ sản phẩm
        raw = (ROOT / 'dist' / 'index.html').read_text(encoding='utf-8')
        rh = pg.evaluate("""(raw) => { const d = new DOMParser().parseFromString(raw, 'text/html'), ids = ['stat-total', 'stat-linked', 'places-count'];
          const desc = d.querySelector('meta[name="description"]').content, og = d.querySelector('meta[property="og:description"]').content;
          const names = __city.pickables.flatMap((p) => (p.lot.products || []).map((q) => q.name));
          return [ids.filter((i) => d.getElementById(i).textContent !== document.getElementById(i).textContent), desc === og, desc.length, names.filter((n) => !desc.includes(n))]; }""", raw)
        check('A0b HTML gốc: số công trình, số sản phẩm khớp trang đang chạy; mô tả giống thẻ og, tối đa 160 ký tự, nhắc đủ sản phẩm', rh[0] == [] and rh[1] and rh[2] <= 160 and rh[3] == [], str(rh))
        pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
        check('A1 nhấn Enter ở LÊN SÓNG: màn chờ tắt, đoạn mở đầu chạy', pg.evaluate("document.getElementById('loading').classList.contains('done') && !document.getElementById('intro').hidden && document.body.classList.contains('intro')"))
        pg.evaluate("(() => { const i = document.getElementById('intro'); if (!i.hidden) document.getElementById('intro-skip').click(); })()")   # nút đang chạy hiệu ứng nên bấm bằng mã
        pg.wait_for_timeout(400)
        check('A2 bỏ qua intro', pg.evaluate("document.getElementById('intro').hidden && !document.body.classList.contains('intro')"))
        check('A3 lớp tải đã ẩn', pg.wait_for_function("document.getElementById('loading').hidden", timeout=5000) is not None)
        pg.wait_for_function("__city.state.wxStatus === 'ok'", timeout=120000)
        check('A3b trực tiếp: giờ thật Việt Nam + thời tiết từ dữ liệu', pg.evaluate("__city.state.mode") == 'live' and abs(pg.evaluate("__city.clockHour()") - vn_hour()) < 0.05
              and pg.inner_text('#wx-temp') == '23°' and pg.inner_text('#wx-label') == 'Nhiều mây' and 'latitude=21.0285' in calls[0], f"{pg.inner_text('#wx-temp')} {pg.inner_text('#wx-label')}")
        check('A3c ghi nguồn Open-Meteo kèm liên kết', pg.evaluate("document.querySelector('#wxpanel .credit a').href.startsWith('https://open-meteo.com')"))
        wait_still(pg)
        pg.click('#btn-places'); pg.wait_for_timeout(200)
        n = pg.evaluate("document.querySelectorAll('#places .pitem').length")
        check('A4 danh sách có 29 điểm', n == 29, str(n))
        check('A5 aria-expanded=true', pg.get_attribute('#btn-places', 'aria-expanded') == 'true')
        ic = pg.evaluate("""() => { const all = [...document.querySelectorAll('svg.ic')];
          const badRect = all.filter(s => [...s.querySelectorAll('rect')].some(r => !r.getAttribute('width') || !r.getAttribute('height'))).length;
          const shown = all.filter(s => s.getClientRects().length), empty = shown.filter(s => { const b = s.getBBox(); return !(b.width > 1 && b.height > 1); }).length;
          return [all.length, shown.length, badRect, empty]; }""")
        check('A5b mọi biểu tượng vẽ đủ hình', ic[2] == 0 and ic[3] == 0, f'tổng {ic[0]}, đang hiện {ic[1]}, rect lỗi {ic[2]}, rỗng {ic[3]}')
        pg.click('#places .pitem[data-id="benh-vien"]'); pg.wait_for_timeout(300)
        check('A6 chọn từ danh sách → thẻ Bệnh viện', pg.inner_text('#lt-name') == 'Bệnh viện' and pg.evaluate("!document.getElementById('lower').hidden"))
        check('A7 danh sách tự đóng + hash', pg.evaluate("document.getElementById('places').hidden && location.hash === '#benh-vien'"))
        wait_still(pg); pg.wait_for_timeout(400); pg.screenshot(path=str(OUT / 'f_select.png'))
        bad = pg.evaluate("""() => { const out = []; const ids = [...document.querySelectorAll('#places .pitem')].map(b => b.dataset.id);
          for (const id of ids) { __city.select(id, {fly:false}); const p = __city.byId.get(id);
            const name = document.getElementById('lt-name').textContent, idx = document.getElementById('lt-idx').textContent;
            if (name !== p.lot.name) out.push(id + ': tên ' + name); if (!/^\\d\\d \\/ 29$/.test(idx)) out.push(id + ': idx ' + idx);
            if (!(p.radius > 0 && p.height > 0)) out.push(id + ': hộp');
            const B = __city.BOUNDS; if (p.center.x < B.x0 || p.center.x > B.x1 || p.center.z < B.z0 || p.center.z > B.z1) out.push(id + ': ngoài vùng xem'); }
          return out; }""")
        check('A8 cả 29 thẻ đúng tên, số thứ tự, nằm trong vùng xem', not bad, '; '.join(bad))
        edge = pg.evaluate("""() => { const B = __city.MAP_BOUNDS, P = __city.pickables; const d = (f) => Math.min(...P.map(f));
          return [d(p => Math.abs(p.center.x - p.lot.fp[0] / 2 - B.x0)), d(p => Math.abs(B.x1 - p.center.x - p.lot.fp[0] / 2)), d(p => Math.abs(p.center.z - p.lot.fp[1] / 2 - B.z0)), d(p => Math.abs(B.z1 - p.center.z - p.lot.fp[1] / 2))].map(v => +v.toFixed(2)); }""")
        check('A8b mỗi mép vùng của bản đồ nhỏ đều có công trình cách đúng 5 đơn vị', all(abs(e - 5) < 0.6 for e in edge), str(edge))
        # camera đi tới được cảnh ở chân núi (hồ, đồi ngắm cảnh, trang trại): vùng xem bao các chỗ đó, đặt tâm nhìn vào đó không bị kéo về
        reach = pg.evaluate("""() => { const c = __city, B = c.BOUNDS, out = [];
          for (const s of c.SCENERY) { const inB = s.x >= B.x0 && s.x <= B.x1 && s.z >= B.z0 && s.z <= B.z1, sh = c.rig.shot(); sh.target.set(s.x, 1, s.z); c.rig.apply(sh); c.rig.update(0);
            out.push(inB && Math.hypot(c.rig.target.x - s.x, c.rig.target.z - s.z) < 0.5); }
          c.view(null); return out; }""")
        check('A8c camera tới được hồ, đồi ngắm cảnh và trang trại ở chân núi', len(reach) == 3 and all(reach), str(reach))
        pg.evaluate("__city.select('quang-truong', {fly:false})"); pg.evaluate("document.activeElement && document.activeElement.blur()")
        pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(150)
        check('A9 → sang điểm kế tiếp', pg.evaluate("__city.state.selected && __city.state.selected.lot.id") == 'toa-thi-chinh')
        pg.keyboard.press('ArrowLeft'); pg.keyboard.press('ArrowLeft'); pg.wait_for_timeout(150)
        check('A10 ← vòng về điểm cuối', pg.evaluate("__city.state.selected.lot.id") == 'nha-may')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        check('A11 Esc bỏ chọn', pg.evaluate("__city.state.selected === null && document.getElementById('lower').hidden && location.hash === ''"))
        for i, k in enumerate(['clear', 'cloudy', 'rain', 'storm', 'fog']):
            pg.keyboard.press(str(i + 1)); pg.wait_for_timeout(80)
            ok = pg.evaluate(f"__city.state.mode === 'sim' && __city.state.preset === '{k}' && document.querySelector('#wx-seg [data-w=\"{k}\"]').getAttribute('aria-checked') === 'true'")
            check(f'A12.{i+1} phím {i+1} → mô phỏng {k}', ok)
        check('A12b chuyển sang mô phỏng: nhãn đồng hồ và nút Về trực tiếp', pg.inner_text('#mode-text') == 'Mô phỏng' and pg.inner_text('#tl-live-text') == 'Về trực tiếp' and pg.get_attribute('#tl-live', 'aria-pressed') == 'false')
        pg.keyboard.press('1')
        pg.keyboard.press(' '); pg.wait_for_timeout(100)
        check('A13 Space chạy thời gian', pg.evaluate("__city.state.playing"))
        h0 = pg.evaluate("__city.state.hour"); pg.wait_for_timeout(1500); h1 = pg.evaluate("__city.state.hour")
        check('A14 giờ tăng khi chạy', (h1 - h0) % 24 > 0.01, f'{h0:.3f}→{h1:.3f}')
        pg.keyboard.press(' '); check('A15 Space dừng', not pg.evaluate("__city.state.playing"))
        d0 = pg.evaluate("__city.rig.shot().dist"); pg.keyboard.press('='); wait_still(pg); d1 = pg.evaluate("__city.rig.shot().dist")
        pg.keyboard.press('-'); wait_still(pg); d2 = pg.evaluate("__city.rig.shot().dist")
        check('A16 +/- phóng to thu nhỏ', d1 < d0 and d2 > d1, f'{d0:.0f}→{d1:.0f}→{d2:.0f}')
        pg.evaluate("__city.select('cho')"); pg.keyboard.press('h'); wait_still(pg)
        dh = pg.evaluate("[__city.rig.shot().dist, __city.HOME.dist]")
        check('A17 H về toàn cảnh', abs(dh[0] - dh[1]) < 1 and pg.evaluate("__city.state.selected === null"), str(dh))
        pg.evaluate("""() => { const r = document.getElementById('tl-range'); r.value = '1260'; r.dispatchEvent(new Event('input', {bubbles:true})); }""")
        settle(pg, "document.getElementById('clock-hh').textContent === '21'")
        check('A18 kéo thanh thời gian → 21:00 (mô phỏng)', abs(pg.evaluate("__city.state.hour") - 21) < 0.01 and pg.inner_text('#clock-hh') == '21' and pg.evaluate("__city.state.mode") == 'sim')
        settle(pg, "document.getElementById('wx-label').textContent === 'Trời quang'")
        check('A19 ban đêm: chip đổi thành Trời quang', 'Trời quang' in pg.inner_text('#wx-seg [data-w="clear"]') and pg.inner_text('#wx-label') == 'Trời quang')
        pg.click('#tl-live'); settle(pg, "__city.state.mode === 'live' && document.getElementById('wx-label').textContent === 'Nhiều mây'")
        check('A20 nút Trực tiếp: về giờ thật và thời tiết thật', pg.evaluate("__city.state.mode") == 'live' and abs(pg.evaluate("__city.clockHour()") - vn_hour()) < 0.05
              and pg.inner_text('#wx-label') == 'Nhiều mây' and pg.evaluate("[...document.querySelectorAll('#wx-seg button')].every(b => b.getAttribute('aria-checked') === 'false')"))
        pg.evaluate("__city.setHour(15.5)")
        for k, lbl in [('rain', 'Mưa'), ('storm', 'Giông'), ('fog', 'Sương mù'), ('cloudy', 'Nhiều mây'), ('clear', 'Nắng')]:
            pg.click(f'#wx-seg [data-w="{k}"]'); settle(pg, f"document.getElementById('wx-label').textContent === '{lbl}'")
            check(f'A21 bấm chip {k}', pg.evaluate(f"__city.state.preset === '{k}' && __city.state.mode === 'sim'") and pg.inner_text('#wx-label') == lbl, pg.inner_text('#wx-label'))
        pg.keyboard.press('l'); pg.wait_for_timeout(200)
        check('A21b phím L về trực tiếp', pg.evaluate("__city.state.mode") == 'live')
        # bảng thời tiết và đổi địa điểm
        pg.click('#btn-loc'); pg.wait_for_timeout(300)
        wp = pg.evaluate("[!document.getElementById('wxpanel').hidden, document.querySelectorAll('#loc-list button').length, document.querySelector('#loc-list [aria-checked=\"true\"]').textContent, document.querySelector('#wx-now .big').textContent, document.querySelectorAll('#wx-days .wx-day').length]")
        check('A22 bảng thời tiết: 8 nơi, Hà Nội được chọn, nhiệt độ, 4 ngày dự báo', wp == [True, 8, 'Hà Nội', '23°', 4], str(wp))
        ncalls = len(calls); pg.click('#loc-list button[data-loc="hue"]'); pg.wait_for_function("__city.state.wxStatus === 'ok' && __city.state.loc.id === 'hue'", timeout=120000)
        settle(pg, "document.getElementById('loc-name').textContent === 'Huế'")
        check('A23 đổi sang Huế: gọi đúng toạ độ, đồng hồ ghi Huế', len(calls) > ncalls and 'latitude=16.4637' in calls[-1] and pg.inner_text('#loc-name') == 'Huế', calls[-1][:90])
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150); pg.click('#btn-loc'); pg.wait_for_timeout(300)
        fl = pg.evaluate("document.activeElement && document.activeElement.dataset.loc")
        check('A23b mở lại bảng thời tiết: con trỏ bàn phím ở nơi đang xem (Huế), không phải nơi đầu danh sách', fl == 'hue', str(fl))
        pg.click('#loc-list button[data-loc="ha-noi"]'); pg.wait_for_function("__city.state.loc.id === 'ha-noi' && __city.state.wxStatus === 'ok'", timeout=120000)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        check('A24 Esc đóng bảng thời tiết', pg.evaluate("document.getElementById('wxpanel').hidden"))
        # mở Các điểm khi đang chọn một công trình: con trỏ bàn phím ở công trình đó
        pg.evaluate("__city.select('benh-vien', {fly:false})"); pg.click('#btn-places'); pg.wait_for_timeout(200)
        fp = pg.evaluate("document.activeElement && document.activeElement.dataset.id")
        check('A24b mở Các điểm khi đang chọn Bệnh viện: con trỏ bàn phím ở Bệnh viện', fp == 'benh-vien', str(fp))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150); pg.evaluate("__city.view(null)"); pg.wait_for_timeout(300)
        # cài đặt + chất lượng
        pg.click('#btn-settings'); pg.wait_for_timeout(200)
        check('A25 mở cài đặt', pg.evaluate("!document.getElementById('settings').hidden && document.getElementById('places').hidden"))
        fq = pg.evaluate("document.activeElement && document.activeElement.dataset.q")
        check('A25b mở Cài đặt: con trỏ bàn phím ở mức đang dùng (Thấp), không phải Tự động', fq == 'low', str(fq))
        for q in ['medium', 'high', 'low', 'auto']:
            pg.click(f'#q-seg [data-q="{q}"]'); pg.wait_for_timeout(1200)
            st = pg.evaluate("[__city.state.quality, __city.state.tier]")
            check(f'A26 chất lượng {q}', st[0] == q and (q == 'auto' or st[1] == q) and not errs_of(logs), str(st))
        # mức Vừa: khử răng cưa bằng SMAA ở lượt cuối, bộ đệm không dùng MSAA (MSAA trên bộ đệm half-float quá nặng với card tích hợp)
        pg.click('#q-seg [data-q="medium"]'); pg.wait_for_timeout(1200)
        aa = pg.evaluate("(() => { const c = __city.post.composer, l = c && c.passes[c.passes.length - 1]; return [__city.state.tier, c ? c.renderTarget1.samples : -1, !!(l && l.edgesRT && l.weightsRT)]; })()")
        check('A26b mức Vừa khử răng cưa bằng SMAA, không dùng MSAA', aa == ['medium', 0, True] and not errs_of(logs), str(aa))
        pg.click('#q-seg [data-q="auto"]'); pg.wait_for_timeout(1200)
        # Tự động ở mức Thấp: máy chậm thì giảm độ phân giải 3D (giả lập khung hình chậm: mỗi khung chờ thêm 45 ms)
        pg.evaluate("""() => { const raf = window.requestAnimationFrame.bind(window); window.__slow = true;
          window.requestAnimationFrame = (cb) => raf((t) => { if (window.__slow) { const e = performance.now() + 45; while (performance.now() < e); } cb(t); }); }""")
        settle(pg, '__city.post.scale < 1', 40000)
        sc = pg.evaluate("[__city.state.quality, __city.state.tier, __city.post.scale, __city.renderer.domElement.width, Math.floor(innerWidth * __city.post.pr), document.getElementById('q-note').textContent]")
        pg.evaluate('window.__slow = false')
        check('A26c Tự động, mức Thấp, máy chậm: tự giảm độ phân giải 3D, canvas nhỏ lại, ghi chú báo độ phân giải',
              sc[0] == 'auto' and sc[1] == 'low' and sc[2] in (0.85, 0.75) and abs(sc[3] - sc[4]) <= 1 and f'độ phân giải {round(sc[2] * 100)}%' in sc[5], str(sc))
        pg.click('#q-seg [data-q="low"]'); pg.wait_for_timeout(600)
        sc = pg.evaluate("[__city.post.scale, __city.renderer.domElement.width, innerWidth, document.getElementById('q-note').textContent]")
        check('A26d tự chọn Thấp: trở lại đủ độ phân giải, ghi chú không còn độ phân giải', sc[0] == 1 and sc[1] == sc[2] and 'độ phân giải' not in sc[3], str(sc))
        pg.click('#q-seg [data-q="auto"]'); pg.wait_for_timeout(600)
        # Tự động nâng mức khi máy dư sức, không báo gì; nâng xong mà kém mượt thì trở về và không thử lại; tự chọn mức thì giữ nguyên; điện thoại chỉ lên tới Vừa.
        # Giả lập: bỏ qua phần vẽ cho khung hình thật nhanh, hoặc mỗi khung chờ thêm 30 ms (đo ra khoảng 37–40 hình mỗi giây: chưa tới ngưỡng hạ 34, nhưng kém mượt hơn lúc chưa nâng)
        FAST_JS = """() => { const c = __city, draw = c.post.render.bind(c.post), raf = window.requestAnimationFrame.bind(window), say = c.ui.toast; window.__fast = true; window.__said = [];
          c.post.render = (...a) => { if (!window.__fast) draw(...a); }; c.ui.toast = (m, ...a) => { __said.push(m); say.call(c.ui, m, ...a); };
          window.requestAnimationFrame = (cb) => raf((t) => { if (window.__slow) { const e = performance.now() + 30; while (performance.now() < e); } cb(t); }); c.applyQuality('low'); c.setTimeScale(0.8); }"""
        p2, l2, c2, w2 = newpage(b, URL + '?nointro&sim&reduce', viewport={'width': 1280, 'height': 800}); p2.evaluate(FAST_JS); tier = lambda: p2.evaluate('__city.state.tier')
        settle(p2, "__city.state.tier === 'high'", 60000); r = [tier()]; p2.evaluate('window.__fast = false'); p2.wait_for_timeout(1500)
        p2.evaluate('window.__fast = window.__slow = true'); settle(p2, "__city.state.tier === 'medium'", 40000); r.append(tier())
        p2.evaluate('window.__slow = false'); p2.wait_for_timeout(20000); r.append(tier())
        p2.evaluate("__city.ui.h.quality('low')"); p2.wait_for_timeout(20000); r += [tier(), p2.evaluate('__said'), errs_of(l2)[:2]]; p2.context.close()
        check('A26e Tự động: máy dư sức thì tự nâng tới Cao, kém mượt thì trở về Vừa và không thử lại, không báo gì; tự chọn Thấp thì ở yên', r == ['high', 'medium', 'medium', 'low', [], []], str(r))
        p2, l2, c2, w2 = newpage(b, URL + '?nointro&sim&reduce', viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); r = [tier()]; p2.evaluate(FAST_JS)
        settle(p2, "__city.state.tier === 'medium'", 40000); r.append(tier()); p2.wait_for_timeout(20000); r += [tier(), errs_of(l2)[:2]]; p2.context.close()
        check('A26f Tự động trên điện thoại: bắt đầu ở Thấp, dư sức thì lên Vừa, không lên Cao', r == ['low', 'medium', 'medium', []], str(r))
        # máy có card rời (giả lập tên card) mở ở mức Cao; đã từng tự nâng rồi bấm lại Tự động thì mức Cao vẫn chỉ hạ khi dưới 34 hình mỗi giây, không phải 45
        p2, l2, c2, w2 = newpage(b, URL + '?nointro&sim&reduce', viewport={'width': 1280, 'height': 800})
        p2.add_init_script("""Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); const g = WebGL2RenderingContext.prototype.getParameter; WebGL2RenderingContext.prototype.getParameter = function (k) { return k === 37446 ? 'NVIDIA GeForce RTX' : g.call(this, k); };""")
        p2.reload(); p2.wait_for_function('window.__city !== undefined', timeout=180000); r = [tier()]; p2.evaluate(FAST_JS)
        settle(p2, "__city.state.tier === 'medium'", 40000); r.append(tier()); p2.evaluate("__city.ui.h.quality('auto')"); r.append(tier()); p2.evaluate('window.__slow = true'); p2.wait_for_timeout(18000); r += [tier(), errs_of(l2)[:2]]; p2.context.close()
        check('A26g Tự động trên máy có card rời: mở ở Cao, chạy 37–40 hình mỗi giây vẫn giữ Cao', r == ['high', 'medium', 'high', 'high', []], str(r))
        pg.click('#opt-labels'); pg.wait_for_timeout(200); check('A27 tắt nhãn', pg.evaluate("__city.state.labels === false"))
        pg.click('#opt-labels'); pg.wait_for_timeout(200); check('A28 bật lại nhãn', pg.evaluate("__city.state.labels === true"))
        pg.click('#opt-flash'); check('A29 tắt chớp', pg.evaluate("__city.weather.flashesEnabled === false")); pg.click('#opt-flash')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        check('A30 Esc đóng cài đặt', pg.evaluate("document.getElementById('settings').hidden"))
        # giới thiệu và liên hệ: chữ lấy từ src/about.js, sản phẩm từ trường product trong src/lots.js (không ghi cứng ở đây, để sửa nội dung không làm hỏng test)
        pg.click('#btn-about'); pg.wait_for_timeout(200)
        ab = pg.evaluate("""() => { const p = document.getElementById('about'), h = [...p.querySelectorAll('h3')];
          const count = (el) => { let n = 0; for (let e = el && el.nextElementSibling; e && e.tagName === 'A'; e = e.nextElementSibling) n++; return n; };
          const m = /^Sản phẩm đang chạy \\((\\d+)\\)$/.exec(h[1] ? h[1].textContent : '');
          return [!p.hidden, document.getElementById('btn-about').getAttribute('aria-expanded'), !!p.querySelector('h2').textContent.trim(), h[0] && h[0].textContent,
            count(h[0]) > 0, m ? +m[1] : -1, count(h[1]), +document.getElementById('stat-linked').textContent]; }""")
        check('A30b mở Giới thiệu: Liên hệ ở trên, số sản phẩm khớp số sản phẩm ở góc trái', ab[:5] == [True, 'true', True, 'Liên hệ', True] and ab[5] == ab[6] == ab[7], str(ab))
        check('A30c mở bảng thì con trỏ bàn phím vào liên kết đầu', pg.evaluate("document.activeElement === document.querySelector('#about a[href]')"))
        bad = pg.evaluate("""() => [...document.querySelectorAll('#about a')].map(a => [a.getAttribute('href') || '', a.getAttribute('target'), a.getAttribute('rel') || ''])
          .filter(([h, t, r]) => !(/^https?:\\/\\//.test(h) ? t === '_blank' && r.includes('noopener') : /^mailto:[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(h) && t === null)).map(([h]) => h)""")
        check('A30d liên kết an toàn: http(s) mở tab mới kèm noopener, hoặc mailto', not bad, str(bad))
        mails = pg.evaluate("[...document.querySelectorAll('#about a[href^=\"mailto:\"]')].map(a => a.getAttribute('href').slice(7))")
        html = (ROOT / 'dist' / 'index.html').read_text(encoding='utf-8')
        check('A30e file HTML không chứa nguyên địa chỉ email (chỉ ghép lúc chạy)', all(m not in html for m in mails), f'{len(mails)} email')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150); s1 = pg.evaluate("[document.getElementById('about').hidden, document.getElementById('btn-about').getAttribute('aria-expanded')]")
        pg.click('#btn-about'); pg.wait_for_timeout(150); pg.click('#brand'); pg.wait_for_timeout(150); s2 = pg.evaluate("document.getElementById('about').hidden")
        pg.click('#btn-about'); pg.wait_for_timeout(150); pg.click('#btn-places'); pg.wait_for_timeout(150); s3 = pg.evaluate("[document.getElementById('about').hidden, document.getElementById('places').hidden]")
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        check('A30f đóng Giới thiệu bằng Esc, bấm ra ngoài, hoặc mở Các điểm', s1 == [True, 'false'] and s2 and s3 == [True, False], f'{s1} {s2} {s3}')
        # bản đồ nhỏ
        box = pg.locator('#mm').bounding_box(); tgt0 = pg.evaluate("[__city.rig.target.x, __city.rig.target.z]")
        pg.mouse.click(box['x'] + box['width'] * 0.25, box['y'] + box['height'] * 0.4); pg.wait_for_timeout(100)
        fl = pg.evaluate("__city.rig.flying"); wait_still(pg); tgt1 = pg.evaluate("[__city.rig.target.x, __city.rig.target.z]")
        check('A31 bấm bản đồ nhỏ → bay tới', fl and abs(tgt1[0] - tgt0[0]) > 10, f'{tgt0}→{tgt1}')
        # thu phóng bằng con lăn: mượt, không nhảy cóc. Khoảng cách camera được ghi ngay trong trang ở từng khung hình, từ trước khi lăn tới lúc zoom dừng
        # (trước đây Python hỏi 60 ms một lần, mỗi lần phải chờ trang vẽ xong khung đang dở; máy bận thì lấy được quá ít mẫu, bài hỏng lúc được lúc không)
        pg.evaluate("__city.view(null)"); pg.wait_for_timeout(500)
        free = pg.evaluate("""() => { for (let y = 0.35; y < 0.65; y += 0.05) for (let x = 0.35; x < 0.65; x += 0.05) { const e = document.elementFromPoint(x * innerWidth, y * innerHeight); if (e && e.id === 'scene') return [x * innerWidth, y * innerHeight]; } return null; }""")
        pg.mouse.move(free[0], free[1])
        pg.evaluate("""() => { const c = __city, t0 = performance.now(), z = window.__zs = { on: true, seen: false, d: [] };
          const rec = () => { if (!z.on) return; const zm = !!c.rig.zoom; z.d.push([c.rig.shot().dist, zm]);
            if (zm) z.seen = true; else if (z.seen || performance.now() - t0 > 8000) z.on = false;   // zoom xong thì dừng; không thấy zoom sau 8 giây cũng dừng
            requestAnimationFrame(rec); };
          requestAnimationFrame(rec); }""")
        dA = pg.evaluate("__city.rig.shot().dist"); pg.mouse.wheel(0, -240)
        settle(pg, '!window.__zs.on', 15000)
        zs = pg.evaluate("window.__zs.on = false, window.__zs.d")
        d = [s[0] for s in zs]; frames = sum(1 for s in zs if s[1]); dB = d[-1] if d else dA
        jumps = [abs(d[i + 1] - d[i]) for i in range(len(d) - 1)]; total = abs(dA - dB)
        check('A32 con lăn: thu phóng mượt qua nhiều khung hình, không nhảy một lần', total > 40 and frames >= 4 and max(jumps + [0]) < 0.6 * total, f'{dA:.0f}→{dB:.0f}, {frames} khung hình, bước lớn nhất {max(jumps + [0]):.0f}')
        # không đi ra ngoài vùng có công trình
        pg.evaluate("""() => { const s = __city.rig.shot(); s.target.set(900, 1, -900); __city.rig.apply(s); }"""); pg.wait_for_timeout(400)
        tg = pg.evaluate("[__city.rig.target.x, __city.rig.target.z, __city.BOUNDS]")
        check('A33 camera bị giữ trong vùng có công trình', tg[0] <= tg[2]['x1'] + 0.01 and tg[1] >= tg[2]['z0'] - 0.01, f'{tg[0]:.1f},{tg[1]:.1f}')
        # chuột: bấm vào toà nhà trong cảnh 3D
        pg.evaluate("__city.view(null)"); pg.wait_for_timeout(600)
        sp = pg.evaluate("""() => { const p = __city.byId.get('tttm'), v = p.center.clone(); v.y = p.center.y + (p.top.y - p.center.y) * 0.5; v.project(__city.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }""")
        pg.mouse.move(sp[0], sp[1]); pg.wait_for_timeout(400); pg.mouse.click(sp[0], sp[1]); pg.wait_for_timeout(400)
        check('A34 bấm vào toà nhà trong cảnh 3D', pg.evaluate("__city.state.selected && __city.state.selected.lot.id") == 'tttm', str(sp))
        pg.click('#lt-close'); pg.wait_for_timeout(200)
        check('A35 nút đóng thẻ', pg.evaluate("__city.state.selected === null"))
        # hộp bấm chồng nhau: từ góc máy của Thư viện, hộp của Cầu tàu vui chơi (cao vì bao cả vòng quay) nằm chắn phía trước
        wait_still(pg); pg.evaluate("__city.view('thu-vien')"); pg.wait_for_timeout(600)   # đợi chuyến bay của A34 xong, không thì camera bị kéo đi
        sp = pg.evaluate("(() => { const v = __city.byId.get('thu-vien').hit.position.clone().project(__city.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; })()")
        pg.mouse.move(sp[0], sp[1]); pg.wait_for_timeout(400)
        check('A35b rê vào giữa Thư viện trúng Thư viện (không trúng Cầu tàu vui chơi phía trước)', pg.evaluate("__city.state.hovered && __city.state.hovered.lot.id") == 'thu-vien', str(pg.evaluate("__city.state.hovered && __city.state.hovered.lot.id")))
        wrong = pg.evaluate("""() => { const c = __city, bad = []; for (const p of c.pickables) { c.view(p.lot.id); c.camera.updateMatrixWorld();
          const v = p.hit.position.clone().project(c.camera), q = c.pickAt((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight);
          if (!q || q !== p) bad.push(p.lot.id + '->' + (q && q.lot.id)); } c.view(null); return bad; }""")
        check('A35c từ góc máy của từng công trình, chọn ở giữa trúng đúng công trình đó (29/29)', not wrong, str(wrong))
        pg.mouse.move(5, 450); pg.wait_for_timeout(200)
        check('A36 không có lỗi console (phần A)', not errs_of(logs), '\n'.join(errs_of(logs))[:800])
        pg.close()
    if part in ('all', 'B'):
        # ---------- B: bản tin tuần, rồi bay qua tất cả, ở tốc độ x8 ----------
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 960, 'height': 600})
        pg.wait_for_function("__city.state.wxStatus === 'ok'", timeout=120000); pg.evaluate("__city.setTimeScale(8)")
        pg.click('#btn-tour'); pg.wait_for_timeout(300)
        steps = pg.evaluate("__city.tour.steps.map(s => s.kind)")
        check('B1 bản tin: mở đầu, thời tiết, đủ tin, kết', steps == ['open', 'weather'] + ['item'] * len(NEWS['items']) + ['close'] and pg.evaluate("__city.tour.on && document.body.classList.contains('touring')"), str(steps))
        seen, t0 = {}, time.time()
        while time.time() - t0 < 300:
            st = pg.evaluate("[__city.tour.on, __city.tour.i, document.getElementById('lt-name').textContent, document.getElementById('lt-slot').textContent, __city.state.selected && __city.state.selected.lot.id]")
            if not st[0]: break
            seen.setdefault(st[1], st[2:])
            if st[1] == 1 and 'wx' not in seen: pg.screenshot(path=str(OUT / 'f_news_weather.png')); seen['wx'] = 1
            pg.wait_for_timeout(150)
        check('B2 bản tin chạy hết và tự dừng', not pg.evaluate("__city.tour.on") and 'hết bản tin' in pg.inner_text('#toast').lower(), f'{time.time()-t0:.0f}s')
        check('B3 thẻ thời tiết dùng số liệu thật đã lấy', seen.get(1, [''])[0].startswith('Hà Nội: 23°C'), str(seen.get(1)))
        ok_items = all(seen.get(2 + i, [''])[0] == it['title'] for i, it in enumerate(NEWS['items']))
        places = all((seen.get(2 + i, ['', '', None])[2] == it.get('place')) for i, it in enumerate(NEWS['items']))
        check('B4 từng tin: đúng tiêu đề, camera tới đúng công trình', ok_items and places, str({k: v for k, v in seen.items() if isinstance(k, int)})[:400])
        if NEWS.get('sample'): check('B4b tin có ghi chú nội dung mẫu', 'news/today.json' in seen.get(2, ['', ''])[1])   # bản tin thật thì không có gì để kiểm
        # tạm dừng khi người xem thao tác
        pg.evaluate("__city.setTimeScale(1)"); pg.click('#btn-tour'); pg.wait_for_timeout(300)
        free = pg.evaluate("""() => { for (let y = 0.3; y < 0.7; y += 0.05) for (let x = 0.55; x < 0.95; x += 0.05) { const e = document.elementFromPoint(x * innerWidth, y * innerHeight); if (e && e.id === 'scene') return [x * innerWidth, y * innerHeight]; } return null; }""")
        pg.mouse.move(free[0], free[1]); pg.mouse.wheel(0, -200); pg.wait_for_timeout(400)
        check('B5 cuộn chuột khi đang phát → tạm dừng', pg.evaluate("__city.tour.on && __city.tour.paused"))
        pg.click('#tr-play'); check('B6 tiếp tục', not pg.evaluate("__city.tour.paused"))
        pg.click('#tr-next'); pg.wait_for_timeout(150); check('B7 nút kế tiếp', pg.evaluate("__city.tour.i") == 1)
        pg.click('#tr-stop'); pg.wait_for_timeout(150); check('B8 nút dừng', not pg.evaluate("__city.tour.on"))
        # bay qua tất cả công trình từ danh sách
        pg.evaluate("__city.setTimeScale(8)"); pg.click('#btn-places'); pg.wait_for_timeout(200); pg.click('#btn-flyall'); pg.wait_for_timeout(300)
        check('B9 nút Bay qua tất cả', pg.evaluate("__city.tour.on && __city.tour.kind === 'city' && __city.tour.steps.length === 31"))
        seen, t0, shot_mid = set(), time.time(), False
        while time.time() - t0 < 1200:
            st = pg.evaluate("[__city.tour.on, __city.state.selected && __city.state.selected.lot.id]")
            if st[1]: seen.add(st[1])
            if len(seen) >= 14 and not shot_mid: pg.screenshot(path=str(OUT / 'f_tour_mid.png')); shot_mid = True
            if not st[0]: break
            pg.wait_for_timeout(200)
        check('B10 bay qua đủ 29 điểm rồi tự dừng', len(seen) == 29 and not pg.evaluate("__city.tour.on") and 'tất cả công trình' in pg.inner_text('#toast'), f'{len(seen)} điểm, {time.time()-t0:.0f}s')
        # bản tin tuần: còn mới trong 7 ngày kể từ date (đổi NEWS ngay trong trang để thử cả hai trường hợp)
        def opening(days_ago):
            d = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7) - datetime.timedelta(days=days_ago)).strftime('%Y-%m-%d')
            pg.evaluate(f"__city.stopTour(false); __city.NEWS.date = '{d}'; __city.NEWS.sample = false; __city.NEWS.items[0].tag = ''; __city.startTour('news')"); pg.wait_for_timeout(300)
            return pg.inner_text('#lt-desc')
        a, c = opening(0), opening(6)
        check('B12 bản tin còn mới (hôm nay và 6 ngày trước): ghi số tin trong tuần', all('tin trong tuần của Thanh' in x for x in (a, c)), f'{a} | {c}')
        old = opening(7)
        check('B13 bản tin cũ (7 ngày trước): báo chưa có bản tin mới', old.startswith('Chưa có bản tin mới'), old)
        pg.evaluate("__city.goStep(__city.tour.steps.findIndex(s => s.kind === 'item'))"); pg.wait_for_timeout(300)
        check('B14 tin không ghi tag thì nhãn là Tuần này', pg.inner_text('#lt-cat').strip().lower() == 'tuần này', pg.inner_text('#lt-cat'))
        pg.evaluate('__city.stopTour(false)')
        check('B11 không có lỗi console', not errs_of(logs), '\n'.join(errs_of(logs))[:800])
        pg.close()
    if part in ('all', 'K'):
        # ---------- K: kho bản tin cũ (news/archive/): xem lại số cũ, đường dẫn riêng, quy tắc build ----------
        # chạy build trong thư mục tạm chỉ có news/: hàm kiểm tra bản tin chạy trước mọi bước khác, nên lỗi quy tắc báo ngay; qua được thì mới vướng file khác
        def build_says(name, issue):
            with tempfile.TemporaryDirectory() as tmp:
                arc = Path(tmp) / 'news' / 'archive'; arc.mkdir(parents=True)
                (Path(tmp) / 'news' / 'today.json').write_text(json.dumps({'date': '2026-12-27', 'items': []}), encoding='utf-8')
                (arc / name).write_text(json.dumps(issue), encoding='utf-8')
                r = subprocess.run(['node', str(ROOT / 'tools' / 'build.mjs')], cwd=tmp, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=60); return r.stderr
        ok_issue = {'date': '2026-12-20', 'items': [{'title': 'Tin', 'place': 'truong-hoc'}]}
        said = [build_says('2026-12-20.json', ok_issue), build_says('2026-12-13.json', ok_issue), build_says('so-cu.json', ok_issue), build_says('2026-12-20.json', {**ok_issue, 'sample': True}),
                build_says('2026-12-27.json', {**ok_issue, 'date': '2026-12-27'}), build_says('2026-12-20.json', {**ok_issue, 'items': [{'title': 'Tin', 'place': 'khong-co'}]})]
        rules = ['tên file không khớp', 'tên file phải có dạng', 'bản tin mẫu', 'số cũ phải trước ngày', 'không có công trình mã']
        check('K1 build: số cũ đúng quy tắc thì qua; sai ngày, sai tên file, bản mẫu, không cũ hơn số mới, sai mã công trình thì báo đúng lỗi',
              'news/archive' not in said[0] and all(r in e and 'news/archive' in e for r, e in zip(rules, said[1:])), str([e.strip().splitlines()[4:5] for e in said])[:600])
        # link sản phẩm gõ sai (thiếu chữ, không phải http) thì trang chỉ còn nút "#" bấm không đi đâu: build phải dừng. Chạy trên bản chép của tools/, src/, news/ đặt trong tests/out để vẫn thấy node_modules
        with tempfile.TemporaryDirectory(dir=OUT) as tmp:
            for d in ['tools', 'src', 'news']: shutil.copytree(ROOT / d, Path(tmp) / d)
            f = Path(tmp) / 'src' / 'lots.js'; f.write_text(f.read_text(encoding='utf-8').replace("url: 'https://cochill.vn/', about", "url: 'htps://cochill.vn/', about"), encoding='utf-8')
            r = subprocess.run(['node', 'tools/build.mjs'], cwd=tmp, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=60)
        check('K10 build dừng khi link sản phẩm gõ sai, báo đúng công trình', r.returncode != 0 and 'quang-truong' in r.stderr and 'http' in r.stderr, r.stderr.strip()[-300:])
        # npm run check: đúng năm chỗ chạm cố ý thì qua; dời một công trình lên mặt đường thì báo tên nó và dừng với mã lỗi, để CI đỏ (trước đây lúc nào cũng xanh)
        with tempfile.TemporaryDirectory(dir=OUT) as tmp:
            for d in ['tools', 'src']: shutil.copytree(ROOT / d, Path(tmp) / d)
            run = lambda: subprocess.run(['node', 'tools/check_layout.mjs'], cwd=tmp, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=60)
            f = Path(tmp) / 'src' / 'lots.js'; r = [run()]; f.write_text(f.read_text(encoding='utf-8').replace("cat: 'kinhte',     at: [2, 20],", "cat: 'kinhte',     at: [14, 20],"), encoding='utf-8'); r.append(run())
        check('K11 npm run check: năm chỗ chạm cố ý thì qua, thêm một chỗ khác thì báo lỗi', r[0].returncode == 0 and 'issues: 5' in r[0].stdout and r[1].returncode == 1 and ' cho ' in r[1].stdout, f'{[x.returncode for x in r]} {r[1].stdout.splitlines()[:7]}')
        # số cũ mẫu gắn tạm trong trang thử (kho thật có thể trống hoặc đã có nhiều số); số thứ hai có một tin không ghi nhãn, không ghi công trình
        ARCH = """(n) => { const A = __city.ARCHIVE; A.length = 0; for (let i = 0; i < n; i++) A.push({ date: new Date(Date.UTC(2025, 11, 28 - i * 7)).toISOString().slice(0, 10), sample: false,
          items: [{ title: 'Tin cũ ' + i, detail: 'Chi tiết', place: 'truong-hoc', tag: 'Học tập' }, { title: 'Tin không nhãn', detail: '', place: null, tag: '' }] }); }"""
        ROW = "[...document.querySelectorAll('#lt-slot .lt-issues button:not([hidden])')].map((b) => b.textContent)"
        INFO = f"[document.getElementById('lt-cat').textContent, document.getElementById('lt-name').textContent, document.getElementById('lt-desc').textContent, location.hash, __city.tour.steps.map((s) => s.kind).join(), {ROW}]"
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 1222, 'height': 619}); pg.wait_for_function("__city.state.wxStatus === 'ok'", timeout=120000)
        pg.evaluate(ARCH, 0); pg.evaluate("__city.startTour('news')"); none = pg.evaluate(INFO)
        check('K2 chưa có số cũ: thẻ mở đầu không có hàng chọn số, địa chỉ là đường dẫn của số này', none[5] == [] and none[3] == '#ban-tin-' + NEWS['date'] and 'weather' in none[4], str(none))
        pg.evaluate(ARCH, 6); pg.evaluate("__city.startTour('news')"); first = pg.evaluate(ROW); pg.screenshot(path=str(OUT / 'k_open.png'))
        pg.click('#lt-slot .more'); more = pg.evaluate(f"[{ROW}, __city.tour.paused, document.activeElement.textContent]")
        check('K3 có 6 số cũ: hiện 4 số mới nhất và nút "+2 số"; bấm thì hiện đủ, bản tin tạm dừng, con trỏ bàn phím ở số vừa hiện',
              first == ['28/12/2025', '21/12/2025', '14/12/2025', '07/12/2025', '+2 số'] and len(more[0]) == 6 and more[1] and more[2] == '30/11/2025', f'{first} | {more}')
        pg.click('#lt-slot [data-issue="2025-12-21"]'); pg.wait_for_timeout(200); old = pg.evaluate(INFO); pg.screenshot(path=str(OUT / 'k_old.png'))
        check('K4 bấm một số cũ: thẻ ghi là số cũ đúng ngày, không có phần thời tiết, địa chỉ riêng, chọn được số mới nhất và các số khác',
              old[0] == 'Bản tin số cũ' and '21/12/2025' in old[1] and old[2] == 'Số cũ, 2 tin trong tuần đó của Thanh.' and old[3] == '#ban-tin-2025-12-21' and old[4] == 'open,item,item,close'
              and old[5][:2] == ['Số mới nhất', '28/12/2025'] and pg.evaluate("!__city.tour.paused"), str(old))
        pg.evaluate("__city.goStep(1)"); it1 = pg.evaluate("[document.getElementById('lt-name').textContent, __city.state.selected.lot.id, location.hash]")
        pg.evaluate("__city.goStep(2)"); it2 = pg.evaluate("[document.getElementById('lt-cat').textContent, __city.state.selected]")
        check('K5 tin của số cũ: đúng tiêu đề, đúng công trình, giữ địa chỉ của số; tin không ghi nhãn thì ghi Trong tuần', it1 == ['Tin cũ 1', 'truong-hoc', '#ban-tin-2025-12-21'] and it2 == ['Trong tuần', None], f'{it1} {it2}')
        pg.evaluate("__city.goStep(3)"); pg.click('#lt-slot [data-issue]:first-of-type'); back = pg.evaluate(INFO)
        check('K6 từ thẻ kết của số cũ bấm Số mới nhất: về bản tin tuần này, có thời tiết', back[0] == 'Bản tin' and back[3] == '#ban-tin-' + NEWS['date'] and 'weather' in back[4], str(back))
        pg.evaluate("location.hash = 'ban-tin-2025-12-14'"); pg.wait_for_timeout(200); link = pg.evaluate(INFO)
        pg.click('#tr-stop'); pg.wait_for_timeout(200); end = pg.evaluate("[__city.tour.on, location.hash]")
        check('K7 đổi địa chỉ sang một số cũ thì phát số đó; dừng bản tin thì địa chỉ trở lại như thường', '14/12/2025' in link[1] and end == [False, ''] and not errs_of(logs), f'{link[1]} {end}')
        pg.close()
        # mở thẳng đường dẫn của một số: bỏ qua màn chờ, phát luôn; ngày không có thì mở trang như thường
        pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce#ban-tin-' + NEWS['date'], viewport={'width': 1222, 'height': 619}); pg.wait_for_timeout(500)
        go = pg.evaluate("[document.getElementById('loading').classList.contains('done'), __city.tour.on, __city.tour.kind, location.hash]"); pg.close()
        pg, logs2, calls, wst = newpage(b, URL + '?q=low&reduce#ban-tin-2020-01-05', viewport={'width': 1222, 'height': 619}); pg.wait_for_timeout(500)
        no = pg.evaluate("[document.getElementById('loading').classList.contains('done'), __city.tour.on]"); pg.close()
        check('K8 mở thẳng link một số bản tin thì phát luôn; link số không có thì vào màn chờ như thường', go == [True, True, 'news', '#ban-tin-' + NEWS['date']] and no == [False, False] and not errs_of(logs + logs2), f'{go} {no}')
        # điện thoại, kho 60 số, mở hết: thẻ vẫn nằm trong màn hình, danh sách cuộn được
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 360, 'height': 740}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg.evaluate(ARCH, 60); pg.evaluate("__city.startTour('news')"); pg.wait_for_timeout(900); pg.screenshot(path=str(OUT / 'k_phone.png'))
        pg.tap('#lt-slot .more'); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT / 'k_phone_all.png'))
        r = pg.evaluate("(() => { const c = document.getElementById('lower').getBoundingClientRect(), x = document.querySelector('.lt-issues'); return [c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight, x.scrollHeight > x.clientHeight, x.querySelectorAll('button:not([hidden])').length]; })()")
        bad = [x for x in pg.evaluate(OVERLAP_JS) if 'lower' in x]
        check('K9 điện thoại 360 px, 60 số cũ, mở hết: thẻ nằm trong màn hình, danh sách cuộn được, thẻ không đè lên khung khác', r == [True, True, 60] and not bad and not errs_of(logs), f'{r} {bad}')
        pg.close()
    if part in ('all', 'C'):
        # ---------- C: đổi cỡ cửa sổ ----------
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 1440, 'height': 900}); pg.wait_for_timeout(800)
        check('C0 nút thời tiết phụ chỉ có trên điện thoại', pg.evaluate("getComputedStyle(document.getElementById('btn-wx')).display === 'none'"))
        for (w, h) in [(1440, 900), (1180, 760), (900, 700), (700, 600)]:
            pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(1200)
            ov = pg.evaluate("document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight")
            cv = pg.evaluate("[document.getElementById('scene').clientWidth, innerWidth]")
            check(f'C1 cỡ {w}x{h}: không tràn, canvas phủ kín', ov and cv[0] == cv[1], str(cv))
            pg.evaluate("__city.view('benh-vien')"); pg.wait_for_timeout(900); pg.screenshot(path=str(OUT / f'f_{w}.png'))
            bad = pg.evaluate(OVERLAP_JS); check(f'C2 cỡ {w}x{h}: các khung giao diện không đè nhau', not bad, str(bad))
            pg.evaluate("__city.view(null)")
        pg.set_viewport_size({'width': 1180, 'height': 760}); pg.wait_for_timeout(600); pg.click('#btn-loc'); pg.wait_for_timeout(300)
        r = pg.evaluate("(() => { const p = document.getElementById('wxpanel').getBoundingClientRect(), c = document.getElementById('clock').getBoundingClientRect(); return [p.top >= c.bottom, p.bottom <= innerHeight, p.right <= innerWidth]; })()")
        check('C3 bảng thời tiết mở ngay dưới đồng hồ, nằm gọn trong màn hình', all(r), str(r)); pg.keyboard.press('Escape')
        check('C4 không lỗi', not errs_of(logs), '\n'.join(errs_of(logs))[:500])
        pg.close()
    if part in ('all', 'D'):
        # ---------- D: liên kết sâu, giảm chuyển động, sản phẩm, mất mạng, biểu tượng tab, thẻ chia sẻ ----------
        pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce#benh-vien', viewport={'width': 1440, 'height': 900}); pg.wait_for_timeout(1500)
        check('D1 ?reduce bỏ intro bay', pg.evaluate("document.getElementById('intro').hidden"))
        check('D1b mở thẳng #benh-vien: bỏ qua màn chờ', pg.evaluate("document.getElementById('loading').classList.contains('done')"))
        pg.wait_for_function("__city.state.selected && __city.state.selected.lot.id === 'benh-vien'", timeout=60000)
        check('D2 #benh-vien mở đúng thẻ', pg.inner_text('#lt-name') == 'Bệnh viện')
        check('D3 giảm chuyển động: tắt chớp', pg.evaluate("__city.weather.flashesEnabled === false && document.getElementById('opt-flash').disabled"))
        pg.evaluate("__city.byId.get('quang-truong').lot.products = [{ name: 'Thử', url: 'https://example.com/' }]; __city.select('quang-truong', {fly:false})")
        a = pg.evaluate("[document.querySelector('#lt-slot a') && document.querySelector('#lt-slot a').getAttribute('href'), document.getElementById('lt-slot').textContent]")
        check('D5 thẻ có sản phẩm hiện nút Mở', a[0] == 'https://example.com/' and 'Mở Thử' in a[1], str(a))
        pg.evaluate("__city.byId.get('quang-truong').lot.products = [{ name: 'X', url: 'javascript:alert(1)' }]; __city.select('quang-truong', {fly:false})")
        check('D6 chặn liên kết javascript:', pg.evaluate("document.querySelector('#lt-slot a').getAttribute('href')") == '#')
        # một công trình chứa nhiều sản phẩm: thẻ hiện 3 nút, còn lại gói trong nút "+N sản phẩm"; danh sách Các điểm ghi số sản phẩm
        pg.evaluate("__city.byId.get('quang-truong').lot.products = [1, 2, 3, 4, 5].map((i) => ({ name: 'SP' + i, url: 'https://example.com/' + i })); __city.select('quang-truong', {fly:false}); __city.ui.buildPlaces(__city.pickables)")
        vis = "[[...document.querySelectorAll('#lt-slot a')].filter((a) => !a.hidden).map((a) => a.textContent), document.querySelector('.slot-more') && document.querySelector('.slot-more').textContent, document.querySelector('.slot-more') && document.querySelector('.slot-more').getAttribute('aria-expanded')]"
        m0 = pg.evaluate(vis); pg.click('.slot-more'); m1 = pg.evaluate(vis); pg.click('.slot-more'); m2 = pg.evaluate(vis)
        badge = pg.evaluate("document.querySelector('#places .pitem[data-id=\"quang-truong\"] .pstate').textContent")
        check('D6b 5 sản phẩm: thẻ hiện 3 nút và +2, mở rộng đủ 5, thu gọn lại 3; danh sách ghi 5 sản phẩm',
              m0 == [['Mở SP1', 'Mở SP2', 'Mở SP3'], '+2 sản phẩm', 'false'] and len(m1[0]) == 5 and m1[1:] == ['Thu gọn', 'true'] and m2 == m0 and badge == '5 sản phẩm', f'{m0} | {m1} | {m2} | {badge}')
        pg.wait_for_function("__city.state.wxStatus === 'ok'", timeout=120000)
        wst['mode'] = 'abort'; pg.evaluate("__city.refreshWeather()"); pg.wait_for_function("__city.state.wxStatus === 'stale'", timeout=120000)
        settle(pg, "document.getElementById('wx-temp').textContent === '23°' && document.getElementById('wx-status').textContent.includes('Chưa cập nhật được')")
        check('D7 mất mạng khi đã có số liệu: giữ số liệu gần nhất và báo rõ', pg.inner_text('#wx-temp') == '23°' and 'Chưa cập nhật được' in pg.inner_text('#wx-status'))
        check('D4 không lỗi', not errs_of(logs), '\n'.join(errs_of(logs))[:500])
        pg.close()
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', weather='abort', viewport={'width': 1280, 'height': 800})
        pg.wait_for_function("__city.state.wxStatus === 'error'", timeout=120000); pg.wait_for_timeout(300)
        check('D8 không lấy được thời tiết: vẫn chạy giờ thật, báo rõ, không bịa số liệu',
              pg.evaluate("__city.state.mode") == 'live' and pg.inner_text('#wx-label') == 'Chưa có thời tiết thật' and pg.inner_text('#wx-temp') == '' and abs(pg.evaluate("__city.clockHour()") - vn_hour()) < 0.05
              and 'thời tiết thật' in pg.inner_text('#toast'), pg.inner_text('#wx-label'))
        pg.evaluate("__city.startTour('news')"); pg.wait_for_timeout(300)
        check('D9 bản tin khi không có số liệu: bỏ qua phần thời tiết', pg.evaluate("__city.tour.steps.map(s => s.kind).includes('weather')") is False)
        pg.evaluate("__city.stopTour(false)")
        check('D10 không lỗi', not errs_of(logs), '\n'.join(errs_of(logs))[:500])
        fav = pg.evaluate("""async () => { const l = document.querySelectorAll('link[rel=icon]'); if (l.length !== 1) return [l.length, '', 0];
          const img = new Image(); img.src = l[0].href; try { await img.decode(); } catch { return [1, l[0].href.slice(0, 40), 0]; }
          return [1, l[0].href.slice(0, 40), img.naturalWidth]; }""")
        check('D11 biểu tượng tab: đúng một thẻ, SVG nhúng sẵn, mở được', fav[0] == 1 and fav[1].startswith('data:image/svg+xml,') and fav[2] > 0, str(fav))
        og = pg.evaluate("""async () => { const m = (k) => (document.querySelector(`meta[property="${k}"], meta[name="${k}"]`) || {}).content || '';
          const img = new Image(); img.src = 'preview.jpg'; let size = [0, 0]; try { await img.decode(); size = [img.naturalWidth, img.naturalHeight]; } catch {}
          return { title: m('og:title'), desc: m('og:description'), alt: m('og:image:alt'), card: m('twitter:card'), url: m('og:url'), image: m('og:image'),
            meta: [+m('og:image:width'), +m('og:image:height')], size }; }""")
        check('D12 thẻ chia sẻ: đủ chữ, địa chỉ https đầy đủ, dist/preview.jpg có thật và đúng kích thước khai báo',
              og['title'] and og['desc'] and og['alt'] and og['card'] == 'summary_large_image' and og['url'].startswith('https://')
              and og['image'].startswith('https://') and og['image'].endswith('/preview.jpg') and og['size'][0] > 0 and og['size'] == og['meta'], str(og))
        draws = pg.evaluate(DRAWS_JS)
        check('D13 số lần vẽ mỗi khung (Thấp, 1280x800, toàn cảnh, mô phỏng 15:30 nắng) <= 400: khối đứng yên và bộ phận chuyển động cùng nhau vẫn được gộp', draws <= 400, str(draws))
        # rừng theo mức chất lượng: mức Thấp vẽ bớt cây (rừng gần 60%, rừng xa 50%) và rừng không đổ bóng; mức Vừa vẽ đủ, có bóng
        FOREST_JS = """() => { const by = {}; __city.pickables[0].hit.parent.traverse((o) => { if (o.isInstancedMesh && o.name) by[o.name] = o; });
          return ['ftrunk', 'farpine'].map((k) => by[k] ? [by[k].count, by[k].instanceMatrix.count, by[k].castShadow] : null); }"""
        lo = pg.evaluate(FOREST_JS); pg.evaluate("__city.applyQuality('medium')"); pg.wait_for_timeout(300); me = pg.evaluate(FOREST_JS); pg.evaluate("__city.applyQuality('low')")
        check('D16 rừng: mức Thấp vẽ bớt và không đổ bóng, mức Vừa vẽ đủ và có bóng',
              all(lo) and all(me) and lo[0][0] < lo[0][1] * 0.65 and lo[1][0] < lo[1][1] * 0.55 and lo[0][2] is False and me[0][0] == me[0][1] and me[1][0] == me[1][1] and me[0][2] is True, f'{lo} | {me}')
        # động vật ở trang trại tự đi lại (đổi ma trận từng con mỗi khung)
        ANIM_JS = """() => { const out = []; __city.pickables[0].hit.parent.traverse((o) => { if (o.isInstancedMesh && !o.name && o.material && o.material.vertexColors) for (let i = 0; i < o.count; i++) out.push([...o.instanceMatrix.array.slice(i * 16 + 12, i * 16 + 15)]); }); return out; }"""
        a0 = pg.evaluate(ANIM_JS); pg.evaluate('__city.setTimeScale(8)'); pg.wait_for_timeout(2500); a1 = pg.evaluate(ANIM_JS); pg.evaluate('__city.setTimeScale(1)')
        moved = sum(1 for p, q in zip(a0, a1) if abs(p[0] - q[0]) + abs(p[2] - q[2]) > 0.05)
        check('D17 trang trại có động vật và chúng tự đi lại', len(a0) >= 40 and moved >= 10, f'{len(a0)} con, {moved} con đã di chuyển')
        pg.close()
        # tải ở mức Vừa: shader được biên dịch đúng loại cho bộ đệm hậu kỳ ngay lúc tải, khung đầu không phải biên dịch lại (cách cũ: 77 chương trình)
        pg, logs, calls, wst = newpage(b, URL + '?q=medium&nointro', viewport={'width': 1280, 'height': 800})
        pg.wait_for_function("document.getElementById('loading').hidden", timeout=180000); pg.wait_for_timeout(1500)
        progs = pg.evaluate("__city.renderer.info.programs.length")
        check('D14 tải ở mức Vừa: không biên dịch shader hai lần (tối đa 60 chương trình)', progs <= 60 and not errs_of(logs), str(progs))
        pg.close()
        pg, logs, calls, wst = newpage(b, URL + '?q=low', viewport={'width': 1280, 'height': 800})
        pg.click('#sb-list .sb-seg[data-go="khu-lam-viec"]'); pg.wait_for_timeout(300); pg.wait_for_function('!__city.rig.flying', timeout=90000)
        check('D15 bấm một sản phẩm trên màn chờ: bay tới đúng công trình, mở thẻ, giao diện hiện', pg.evaluate("[__city.state.selected && __city.state.selected.lot.id, document.getElementById('lt-name').textContent, document.body.classList.contains('booting') || document.body.classList.contains('intro')]") == ['khu-lam-viec', 'Khu làm việc', False] and not errs_of(logs))
        pg.close()
        # thẻ cư dân: đóng dấu công trình người xem tự mở; lần đầu, lần gần nhất, số lượt chỉ lưu trong trình duyệt (localStorage, khoá tc.visits)
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 1280, 'height': 800}); pg.wait_for_timeout(500)
        VIS = "JSON.parse(localStorage.getItem('tc.visits') || 'null')"
        RS = """(() => { const p = document.getElementById('resident'), c = p.querySelector('.rs-count');
          return [!p.hidden, c ? c.firstChild.textContent : '', [...p.querySelectorAll('.rs-stamp.on')].map((s) => s.dataset.id), p.querySelectorAll('.rs-stamp').length, !!document.getElementById('rs-clear')]; })()"""
        pg.click('#btn-resident'); pg.wait_for_timeout(200); r0 = pg.evaluate(RS)
        check('D18 thẻ cư dân khi chưa ghé đâu: 0/29, đủ 29 ô dấu, chưa có nút xoá, chưa lưu gì', r0 == [True, '0/29', [], 29, False] and pg.evaluate(VIS) is None, str(r0))
        pg.keyboard.press('Escape'); pg.click('#btn-places'); pg.wait_for_timeout(200); pg.click('#places .pitem[data-id="benh-vien"]'); pg.wait_for_timeout(300)
        v1, t1 = pg.evaluate(VIS), pg.inner_text('#toast')
        pg.evaluate("__city.select('benh-vien', {fly:false})"); v2 = pg.evaluate(VIS)
        mark = pg.evaluate("document.querySelector('#places .pitem[data-id=\"benh-vien\"]').classList.contains('visited')")
        check('D19 chọn Bệnh viện: đóng dấu (báo 1/29), lưu lần đầu và số lượt; chọn lại trong cùng lần mở trang không cộng lượt; danh sách có dấu đã ghé',
              v1 is not None and list(v1) == ['benh-vien'] and v1['benh-vien']['n'] == 1 and 'Bệnh viện' in t1 and '1/29' in t1 and v2 == v1 and mark, f'{v1} | {t1} | {v2} | {mark}')
        pg.evaluate("""() => { const c = __city; c.startTour('city'); c.goStep(3); c.stopTour(false);
          c.startTour('news'); const i = c.tour.steps.findIndex((s) => s.kind === 'item'); if (i >= 0) c.goStep(i); c.stopTour(false); }""")
        check('D20 Bay qua tất cả và Phát bản tin đi qua công trình không tính là đã ghé', list(pg.evaluate(VIS)) == ['benh-vien'], str(pg.evaluate(VIS)))
        pg.click('#btn-resident'); pg.wait_for_timeout(200); r1 = pg.evaluate(RS)
        when = pg.evaluate("document.querySelector('#resident .rs-stamp.on .rs-when').textContent")
        check('D21 thẻ sau khi ghé: 1/29, ô Bệnh viện đã đóng dấu kèm ngày và số lượt, có nút xoá', r1 == [True, '1/29', ['benh-vien'], 29, True] and when.endswith('1 lượt'), f'{r1} {when}')
        pg.click('#resident .rs-stamp[data-id="cho"]'); pg.wait_for_timeout(300)
        r = pg.evaluate("[document.getElementById('resident').hidden, __city.state.selected && __city.state.selected.lot.id]")
        check('D22 bấm một ô trên thẻ: thẻ đóng, bay tới công trình đó và đóng dấu luôn', r == [True, 'cho'] and sorted(pg.evaluate(VIS)) == ['benh-vien', 'cho'], f'{r} {pg.evaluate(VIS)}')
        # mở lại trang trong cùng trình duyệt: màn chờ chào lại; ghé lại thì thêm một lượt, giữ lần đầu
        pg.goto(URL + '?q=low'); pg.wait_for_function('window.__city !== undefined', timeout=180000)
        back = pg.evaluate("[!document.getElementById('sb-back').hidden, document.getElementById('sb-back').textContent]")
        pg.click('#sb-go'); pg.wait_for_timeout(300)
        pg.evaluate("(() => { const i = document.getElementById('intro'); if (!i.hidden) document.getElementById('intro-skip').click(); })()"); pg.wait_for_timeout(400)
        pg.evaluate("__city.select('benh-vien', {fly:false})"); v3 = pg.evaluate(VIS)
        check('D23 mở lại trang: màn chờ chào lại kèm số công trình đã ghé (2/29); ghé lại Bệnh viện thì thêm một lượt, giữ lần đầu',
              back[0] and '2/29' in back[1] and v3['benh-vien']['n'] == 2 and v3['benh-vien']['first'] == v1['benh-vien']['first'] and v3['benh-vien']['last'] >= v1['benh-vien']['last'], f'{back} {v3}')
        pg.click('#btn-resident'); pg.wait_for_timeout(200); pg.click('#rs-clear'); armed = pg.inner_text('#rs-clear'); kept = pg.evaluate(VIS) is not None
        pg.click('#rs-clear'); pg.wait_for_timeout(200); r2 = pg.evaluate(RS)
        left = pg.evaluate("document.querySelectorAll('#places .pitem.visited').length")
        check('D24 xoá lịch sử: bấm lần đầu chỉ hỏi lại, bấm lần hai thì xoá hết (thẻ 0/29, danh sách hết dấu, bộ nhớ trống)',
              'lần nữa' in armed and kept and r2[:3] == [True, '0/29', []] and pg.evaluate(VIS) is None and left == 0, f'{armed} {kept} {r2} {left}')
        pg.keyboard.press('Escape')
        check('D25 không lỗi (thẻ cư dân)', not errs_of(logs), '\n'.join(errs_of(logs))[:500])
        pg.close()
        # trình duyệt chặn lưu (đọc localStorage là báo lỗi): vẫn đóng dấu trong lần mở trang này, thẻ báo rõ là không giữ được
        ctx = b.new_context(viewport={'width': 1280, 'height': 800})
        ctx.add_init_script("Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Bị chặn', 'SecurityError'); } })")
        pg = ctx.new_page(); logs = []; pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        pg.route('https://api.open-meteo.com/**', lambda route: route.fulfill(status=200, body=FIX, headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'}))
        pg.goto(URL + '?q=low&nointro'); pg.wait_for_function('window.__city !== undefined', timeout=180000)
        pg.evaluate("__city.select('benh-vien', {fly:false})"); pg.click('#btn-resident'); pg.wait_for_timeout(200)
        r = pg.evaluate("[document.querySelector('#resident .rs-count').firstChild.textContent, document.querySelector('#resident .credit').textContent]")
        check('D26 trình duyệt chặn lưu: vẫn đóng dấu trong lần mở trang này, thẻ báo không giữ được, không lỗi', r[0] == '1/29' and 'chặn lưu' in r[1] and not logs, f'{r} {logs}')
        ctx.close()
        # màn chờ: bấm khi thành phố còn đang dựng. Để chắc chắn bấm lúc còn đang dựng, giữ thành phố đứng ở bước dựng đầu tiên: hoãn mọi
        # requestAnimationFrame của trang tới khi gọi __release() (Playwright bấm và kiểm tra nút trong thế giới JS riêng nên không bị ảnh hưởng)
        HOLD_JS = """(() => { const raf = window.requestAnimationFrame.bind(window), q = []; let hold = true;
          window.requestAnimationFrame = (cb) => { if (hold) { q.push(cb); return 0; } return raf(cb); };
          window.__release = () => { hold = false; for (const cb of q.splice(0)) raf(cb); }; })()"""
        def heldpage(url):
            ctx = b.new_context(viewport={'width': 1280, 'height': 800}); ctx.add_init_script(HOLD_JS); pg = ctx.new_page(); logs = []
            pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}')); pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
            pg.route('https://api.open-meteo.com/**', lambda route: route.fulfill(status=200, body=FIX, headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'}))
            pg.goto(url); return ctx, pg, logs
        EARLY = """(sel) => { const b = document.querySelector(sel), n = b.querySelector('b');
          return [document.getElementById('loading').classList.contains('ready'), b.getAttribute('aria-pressed'), document.getElementById('load-text').textContent, n ? n.textContent : '']; }"""
        SEG = '#sb-list .sb-seg[data-go="khu-lam-viec"]'
        ctx, pg, logs = heldpage(URL + '?q=low'); pg.click(SEG); early = pg.evaluate(EARLY, SEG)
        pg.evaluate('__release()'); pg.wait_for_function('window.__city !== undefined && !!__city.state.selected', timeout=180000)
        r = pg.evaluate("[__city.state.selected.lot.id, document.getElementById('loading').classList.contains('done')]")
        check('D27 bấm sản phẩm lúc thành phố còn đang dựng: nút sáng, báo sẽ bay tới sản phẩm đó; dựng xong tự vào đúng công trình',
              early[0] is False and early[1] == 'true' and early[2] == f'Dựng xong sẽ bay tới {early[3]}' and r == ['khu-lam-viec', True] and not errs_of(logs), f'{early} {r}')
        ctx.close()
        ctx, pg, logs = heldpage(URL + '?q=low'); pg.click('#sb-go'); early = pg.evaluate(EARLY, '#sb-go')
        pg.evaluate('__release()'); pg.wait_for_function("window.__city !== undefined && document.getElementById('loading').classList.contains('done')", timeout=180000)
        intro = pg.evaluate("document.body.classList.contains('intro') && !document.getElementById('intro').hidden")
        check('D28 bấm LÊN SÓNG lúc còn đang dựng: báo sẽ tự lên sóng; dựng xong tự chạy đoạn mở đầu', early[0] is False and early[1] == 'true' and early[2] == 'Dựng xong sẽ tự lên sóng' and intro and not errs_of(logs), f'{early} {intro}')
        ctx.close()
        ctx, pg, logs = heldpage(URL + '?q=low#benh-vien'); pg.click(SEG); early = pg.evaluate(EARLY, SEG)
        pg.evaluate('__release()'); pg.wait_for_function('window.__city !== undefined && !!__city.state.selected', timeout=180000)
        r = pg.evaluate("[__city.state.selected.lot.id, location.hash]")
        check('D29 mở bằng đường dẫn #benh-vien nhưng bấm một sản phẩm lúc đang dựng: làm theo lần bấm', early[0] is False and early[1] == 'true' and r == ['khu-lam-viec', '#khu-lam-viec'] and not errs_of(logs), f'{early} {r}')
        ctx.close()
        # biển tên sản phẩm: công trình có sản phẩm hiện tên sản phẩm ngay từ toàn cảnh, để người mới biết chỗ nào bấm vào là dùng được
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 1280, 'height': 800}); pg.wait_for_timeout(500)
        pg.evaluate("__city.view(null)"); s = pg.evaluate(SIGNS_JS)
        hint = pg.evaluate("document.querySelector('#hint > span:last-child').textContent")
        check('D30 toàn cảnh: mỗi công trình có sản phẩm mang biển ghi tên sản phẩm, đủ cả, hiện tên (không chỉ biểu tượng), nằm trong màn hình, không đè nhau; dòng hướng dẫn nhắc bấm biển',
              s[0] == s[1] and s[1] >= 1 and s[2] and s[3:7] == [[], 0, [], []] and 'biển tên' in hint, f'{s} | {hint}')
        pg.evaluate("__city.select('quang-truong', {fly:false})")
        one = pg.evaluate("[document.querySelector('#lt-slot .what') && document.querySelector('#lt-slot .what').textContent, __city.byId.get('quang-truong').lot.products[0].about]")
        pg.evaluate("__city.byId.get('quang-truong').lot.products = [{ name: 'A', url: 'https://example.com/a', about: 'Câu A' }, { name: 'B', url: 'https://example.com/b' }]; __city.select('quang-truong', {fly:false})")
        two = pg.evaluate("[!!document.querySelector('#lt-slot .what'), [...document.querySelectorAll('#lt-slot a')].map((a) => a.title)]")
        check('D31 thẻ công trình: một sản phẩm thì có câu giới thiệu cạnh nút mở; nhiều sản phẩm thì câu nằm ở chú thích của từng nút', one[0] and one[0] == one[1] and two == [False, ['Câu A', '']], f'{one} | {two}')
        pg.evaluate("__city.view('truong-hoc')"); near = pg.evaluate(SIGNS_JS)
        pg.evaluate("__city.view(null); __city.state.labels = false"); hidden = pg.evaluate(SIGNS_JS); pg.evaluate("__city.state.labels = true")
        check('D32 đang chọn một công trình thì không biển nào dạt vào mép; tắt nhãn trong Cài đặt thì biển cũng ẩn', near[7] == 0 and not near[5] and len(hidden[3]) == hidden[0] and not errs_of(logs), f'{near} | {hidden}')
        pg.close()
        # camera xoay chậm khoảng 80 độ quanh toàn cảnh (khung giống ảnh Thanh gửi 18/12): biển ít đổi độ cao (trước khi sửa: 6 lần, bật cái một),
        # không biển nào nằm dưới khung giao diện (trước khi sửa: 161 lần The Oval nằm dưới hàng nút); đo luôn thời gian xếp nhãn mỗi khung
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 1222, 'height': 619}); pg.wait_for_timeout(500); wait_still(pg)
        orbit = pg.evaluate("""async () => {
          const rig = __city.rig, ui = __city.ui, s0 = rig.shot(), signs = [...document.querySelectorAll('#markers .mk.sign')], frame = () => new Promise((r) => requestAnimationFrame(r));
          const boxes = [...document.querySelectorAll('.ui')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0), last = signs.map(() => null);
          const f = ui.updateMarkers; let ms = 0, calls = 0; ui.updateMarkers = function (...a) { const t = performance.now(); f.apply(this, a); ms += performance.now() - t; calls++; };
          let lifts = 0, under = 0;
          for (let i = 0; i <= 240; i++) {
            rig.apply({ ...s0, az: s0.az + i * 0.006, polar: s0.polar + Math.sin(i / 40) * 0.04 }); await frame(); await frame();
            signs.forEach((e, k) => { if (e.classList.contains('off')) return; const l = e.style.getPropertyValue('--lift'); if (last[k] !== null && last[k] !== l) lifts++; last[k] = l;
              const r = e.querySelector('.mk-head').getBoundingClientRect(); if (boxes.some((u) => r.left < u.right && r.right > u.left && r.top < u.bottom && r.bottom > u.top)) under++; });
          }
          ui.updateMarkers = f; rig.apply(s0); return [lifts, under, +(ms / calls).toFixed(3)]; }""")
        check('D33 camera xoay chậm: biển đổi độ cao tối đa 5 lần, không biển nào nằm dưới khung giao diện', orbit[0] <= 5 and orbit[1] == 0 and not errs_of(logs), f'{orbit[0]} lần đổi độ cao, {orbit[1]} lần dưới khung, xếp nhãn {orbit[2]} ms/khung')
        # camera hạ thấp thì các công trình xếp sau nhau: biển đã nâng hết cỡ mà vẫn chạm biển khác thì biển xếp sau phải ẩn. Xoay đủ 36 hướng ở góc máy thấp,
        # đếm số hướng có hai biển đang hiện đè nhau và số biển ít nhất còn hiện (trước khi sửa: đè nhau ở 26 trên 36 hướng ở khung điện thoại)
        LOWCAM = """async () => { const s0 = __city.rig.shot(), wait = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); let bad = 0, fewest = 99;
          for (let i = 0; i < 36; i++) { __city.rig.apply({ ...s0, polar: 1.3, az: s0.az + i * Math.PI / 18 }); await wait();
            const R = [...document.querySelectorAll('#markers .mk.sign:not(.off) .mk-head')].map((e) => e.getBoundingClientRect()); fewest = Math.min(fewest, R.length);
            if (R.some((a, k) => R.some((q, n) => n > k && a.left < q.right && a.right > q.left && a.top < q.bottom && a.bottom > q.top))) bad++; }
          return [bad, fewest]; }"""
        low = []
        for w, h, phone in [(390, 844, True), (1280, 800, False)]:
            pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce&nointro&sim', viewport={'width': w, 'height': h}, is_mobile=phone, has_touch=phone)
            pg.add_style_tag(content='.mk, .mk * { transition: none !important; }'); low.append(pg.evaluate(LOWCAM) + errs_of(logs)[:1]); pg.context.close()
        check('D43 camera hạ thấp, xoay đủ một vòng: không có hai biển đang hiện đè nhau, lúc nào cũng còn ít nhất 3 biển', all(len(r) == 2 and r[0] == 0 and r[1] >= 3 for r in low), str(low))
        # tập thẻ (công trình có nhiều sản phẩm): gắn tạm 3 sản phẩm mẫu vào Quảng trường ngay trong trang thử rồi dựng lại biển; biển Quảng trường mang id mk-qt
        # (Trường học cũng là tập thẻ thật, nên không tìm theo lớp stack)
        STACK = """(n) => { const p = __city.byId.get('quang-truong'), real = p.lot.products[0];
          p.lot.products = [real, { name: 'Mẫu A', url: 'https://example.com/a', about: 'Câu giới thiệu mẫu A' }, { name: 'Mẫu B', url: 'https://example.com/b' }].slice(0, n);
          document.getElementById('markers').replaceChildren(); __city.ui._signW = null; __city.ui.buildMarkers(__city.pickables); p.el.id = 'mk-qt'; return real.url; }"""
        # trạng thái tập thẻ: lớp, tên trên biển, cột thẻ hiện hay ẩn, link từng thẻ, thẻ nằm trong màn hình, số thẻ bị khung giao diện che,
        # thẻ gần biển nhất là thẻ đầu (khi cột xoè lên hoặc xuống; xoè sang ngang thì thẻ đầu ở trên cùng)
        FAN = """() => { const e = document.getElementById('mk-qt'), hd = e.querySelector('.mk-head').getBoundingClientRect(), mid = (r) => (r.top + r.bottom) / 2;
          const boxes = [...document.querySelectorAll('.ui, #hint, #lower')].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0);
          const cards = [...e.querySelectorAll('.mk-card')].map((c) => ({ c, r: c.getBoundingClientRect() }));
          return { cls: e.className, head: e.querySelector('.mk-head').textContent, vis: getComputedStyle(e.querySelector('.mk-fan')).visibility, n: cards.length,
            links: cards.map(({ c }) => [c.getAttribute('href'), c.target, c.rel]), op: cards.map(({ c }) => getComputedStyle(c).opacity),
            inside: cards.every(({ r }) => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight),
            covered: cards.filter(({ r }) => boxes.some((u) => r.left < u.right && r.right > u.left && r.top < u.bottom && r.bottom > u.top)).length,
            nearFirst: /f-(left|right)/.test(e.className) || (cards.length > 1 && Math.abs(mid(cards[0].r) - mid(hd)) < Math.abs(mid(cards[1].r) - mid(hd))), sel: __city.state.selected && __city.state.selected.lot.id }; }"""
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 1222, 'height': 619}); pg.wait_for_timeout(500); wait_still(pg)
        real = pg.evaluate(STACK, 3); pg.wait_for_timeout(400); rest = pg.evaluate(FAN)
        check('D34 tập thẻ lúc đứng yên: biển ghi tên sản phẩm đầu, không có chữ "+", có hai lớp mép thẻ phía sau (3 sản phẩm), cột thẻ ẩn',
              rest['head'].strip('‹›') == 'Cờ Chill' and '+' not in rest['head'] and 'stack3' in rest['cls'] and rest['vis'] == 'hidden', str(rest))
        pg.hover('#mk-qt .mk-head'); pg.wait_for_timeout(500); op = pg.evaluate(FAN)
        want = [[real, '_blank', 'noopener'], ['https://example.com/a', '_blank', 'noopener'], ['https://example.com/b', '_blank', 'noopener']]
        check('D35 rê chuột vào tập thẻ: xoè đủ 3 thẻ đúng link, mở tab mới, hiện rõ, nằm trong màn hình, không bị khung giao diện che, thẻ gần biển nhất là sản phẩm đầu',
              'open' in op['cls'] and op['vis'] == 'visible' and op['links'] == want and op['op'] == ['1', '1', '1'] and op['inside'] and op['covered'] == 0 and op['nearFirst'], str(op))
        pg.hover('#mk-qt .mk-card:last-child'); pg.wait_for_timeout(500); still = pg.evaluate(FAN)
        pg.mouse.move(600, 600); settle(pg, "getComputedStyle(document.querySelector('#mk-qt .mk-fan')).visibility === 'hidden'", 5000); gone = pg.evaluate(FAN)   # gập sau 0,25 giây, ẩn hẳn sau 0,25 giây nữa; máy bận thì chờ thêm
        check('D35b di chuột từ biển sang thẻ thì cột vẫn mở; rời cả hai thì cột gập', 'open' in still['cls'] and 'open' not in gone['cls'] and gone['vis'] == 'hidden', f"{still['cls']} | {gone['cls']} {gone['vis']}")
        # bay qua tất cả: tới Quảng trường thì tập thẻ tự xoè như dải tên trên truyền hình, đang bay hoặc sang bước sau thì gập
        tid = pg.evaluate("(() => { __city.startTour('city'); return __city.tour.steps.findIndex((s) => s.id === 'quang-truong'); })()")
        pg.evaluate(f"__city.goStep({tid})"); pg.wait_for_timeout(150); fly = pg.evaluate(FAN)
        wait_still(pg); pg.wait_for_timeout(500); hold = pg.evaluate(FAN)
        pg.evaluate(f"__city.goStep({tid + 1})"); pg.wait_for_timeout(150); nxt = pg.evaluate(FAN); pg.evaluate("__city.stopTour()")
        check('D36 bay qua tất cả: tới Quảng trường thì tập thẻ tự xoè (nằm trong màn hình, không bị thẻ công trình hay khung giao diện che); đang bay hoặc sang bước sau thì gập',
              'open' not in fly['cls'] and 'open' in hold['cls'] and hold['inside'] and hold['covered'] == 0 and 'open' not in nxt['cls'] and not errs_of(logs), f"{fly['cls']} | {hold} | {nxt['cls']}")
        pg.close()
        # điện thoại: chạm lần đầu chỉ xoè, chạm ra ngoài thì gập, chạm biển khi đang xoè thì chọn công trình và gập
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True); pg.wait_for_timeout(500); wait_still(pg)
        pg.evaluate(STACK, 3); pg.wait_for_timeout(400)
        pg.tap('#mk-qt .mk-head'); pg.wait_for_timeout(500); t1 = pg.evaluate(FAN)
        pg.tap('#brand'); pg.wait_for_timeout(500); t2 = pg.evaluate(FAN)
        pg.tap('#mk-qt .mk-head'); pg.wait_for_timeout(500); t3 = pg.evaluate(FAN)
        pg.tap('#mk-qt .mk-head'); pg.wait_for_timeout(500); t4 = pg.evaluate(FAN)
        check('D37 điện thoại: chạm lần đầu xoè (chưa chọn công trình, thẻ nằm trong màn hình, không bị che), chạm ra ngoài thì gập, chạm biển khi đang xoè thì chọn Quảng trường và gập',
              'open' in t1['cls'] and t1['sel'] is None and t1['inside'] and t1['covered'] == 0 and 'open' not in t2['cls'] and 'open' in t3['cls'] and t4['sel'] == 'quang-truong' and 'open' not in t4['cls'] and not errs_of(logs),
              f"{t1} | {t2['cls']} | {t3['cls']} | {t4['cls']} {t4['sel']}")
        pg.close()
        # nút Back của trình duyệt: đóng thẻ, về toàn cảnh mà vẫn ở trong trang; mở, đóng nhiều thẻ chỉ thêm một mục vào lịch sử; Forward mở lại thẻ; đang phát bản tin thì Back thoát bản tin
        pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce&nointro', viewport={'width': 1280, 'height': 800})
        ST = "window.__city ? [__city.state.selected ? __city.state.selected.lot.id : null, document.getElementById('lower').hidden, location.hash, __city.tour.on] : 'đã rời trang'"
        n0 = pg.evaluate("history.length"); pg.evaluate("for (const i of ['benh-vien', 'cho', 'chua']) { __city.select(i); __city.ui.h.close(); } __city.select('benh-vien'); __city.select('truong-hoc')"); r = [pg.evaluate("history.length") - n0]
        pg.go_back(); pg.wait_for_timeout(300); r.append(pg.evaluate(ST))
        if r[-1] != 'đã rời trang':
            pg.go_forward(); pg.wait_for_timeout(300); r.append(pg.evaluate(ST)); pg.go_back(); pg.wait_for_timeout(300)
            pg.evaluate("__city.startTour('news')"); pg.wait_for_timeout(300); r.append(pg.evaluate("[location.hash.startsWith('#ban-tin-'), __city.tour.on]")); pg.go_back(); pg.wait_for_timeout(300); r.append(pg.evaluate(ST))
        check('D38 nút Back đóng thẻ hoặc thoát bản tin thay vì rời trang; lịch sử chỉ thêm một mục; Forward mở lại thẻ',
              r == [1, [None, True, '', False], ['truong-hoc', False, '#truong-hoc', False], [True, True], [None, True, '', False]] and not errs_of(logs), str(r)); pg.context.close()
        # số liệu thời tiết lưu trong trình duyệt bị thiếu mục (ví dụ bản sau này đổi dạng lưu): trang vẫn mở và lấy số liệu mới, không kẹt ở màn chờ
        pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce&nointro', viewport={'width': 1280, 'height': 800})
        settle(pg, "__city.state.wxStatus === 'ok'", 30000); r = []   # đợi trang tự lưu số liệu xong rồi mới thay bằng bản hỏng
        for bad in ['{"loc":{"id":"ha-noi"},"fetchedAt":%d,"temp":20}', '{"loc":{"id":"ha-noi"},"fetchedAt":%d,"temp":20,"code":3,"time":"2026-12-26T10:00"}', '{"loc":{"id":"ha-noi"},"fetchedAt":%d,"temp":20,"code":3,"days":{}}']:
            pg.evaluate("(s) => localStorage.setItem('tc.wx', s)", bad % int(time.time() * 1000)); pg.reload(); settle(pg, "window.__city && __city.state.wxStatus === 'ok'", 30000)
            r.append(pg.evaluate("window.__city ? __city.state.wxStatus : document.getElementById('load-text').textContent"))
        check('D39 số liệu thời tiết đã lưu bị hỏng: trang vẫn mở và lấy số liệu mới', r == ['ok'] * 3 and not errs_of(logs), f'{r} {errs_of(logs)[:2]}'); pg.context.close()
        # lần đầu không lấy được thời tiết (mạng chập chờn, hoặc máy chậm bận dựng hình quá 9 giây): tự thử lại một lần sau 20 giây, không đợi 10 phút; hỏng tiếp thì thôi
        r = []
        for later in ['ok', 'fail']:
            ctx = b.new_context(viewport={'width': 1280, 'height': 800}); pg = ctx.new_page(); pg.clock.install(); n = [0]
            def wx(route):   # gọi ngay trong vòng này nên dùng được later, n của vòng này
                n[0] += 1
                if n[0] > 1 and later == 'ok': route.fulfill(status=200, body=FIX, headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'})
                else: route.abort()
            pg.route('https://api.open-meteo.com/**', wx); pg.goto(URL + '?q=low&reduce&nointro'); pg.wait_for_function("window.__city && __city.state.wxStatus === 'error'", timeout=120000)
            pg.clock.fast_forward(21000); settle(pg, "__city.state.wxStatus === 'ok'", 15000 if later == 'ok' else 1500); pg.clock.fast_forward(60000); pg.wait_for_timeout(500); r.append([pg.evaluate("__city.state.wxStatus"), n[0]]); ctx.close()
        check('D40 lần đầu không lấy được thời tiết thì tự thử lại đúng một lần sau 20 giây', r == [['ok', 2], ['error', 2]], str(r))
        # dựng thành phố bị lỗi giữa chừng: hiện danh sách sản phẩm mở được ngay, thay vì màn chờ có các nút bấm không đi đâu
        r = []
        for lg, word, title in [('vi', 'Mở', 'Có lỗi khi dựng thành phố'), ('en', 'Open', 'Something went wrong')]:
            ctx = b.new_context(viewport={'width': 1280, 'height': 800}); pg = ctx.new_page(); pg.add_init_script("window.requestAnimationFrame = () => { throw new Error('thử lỗi dựng'); }")
            pg.goto(URL + '?q=low&lang=' + lg); settle(pg, "!document.getElementById('nogl').hidden || document.getElementById('load-text').textContent.includes('lỗi') || document.getElementById('load-text').textContent.includes('wrong')", 20000)
            r.append(pg.evaluate("([w, t]) => [document.getElementById('loading').getClientRects().length === 0, document.querySelector('#nogl h2').textContent.startsWith(t), [...document.querySelectorAll('#nogl-products a')].filter((a) => a.getClientRects().length && a.textContent.startsWith(w) && /^https:/.test(a.href)).length]", [word, title])); ctx.close()
        check('D41 dựng thành phố bị lỗi thì hiện danh sách 6 sản phẩm mở được, hai ngôn ngữ', r == [[True, True, 6]] * 2, str(r))
        # đồng hồ cắt xuống phút đang chạy như đồng hồ thật (trước khi sửa: làm tròn, nên từ giây 30 đã hiện phút sau); đúng cả 1440 phút trên thanh thời gian,
        # và giây 0 của phút trên màn chờ (sai số số thực từng làm lùi một phút). Giờ mặt trời mọc, lặn thì làm tròn tới phút gần nhất
        r = []; T = "document.getElementById('%s').textContent"
        for at, q in [('2026-12-26T03:45:40Z', '&nointro'), ('2026-12-26T03:04:00Z', '')]:
            ctx = b.new_context(viewport={'width': 1280, 'height': 800}); pg = ctx.new_page(); pg.clock.set_fixed_time(at); pg.route('https://api.open-meteo.com/**', lambda t: t.abort())
            pg.goto(URL + '?q=low&reduce' + q); settle(pg, "window.__city && " + (T % 'clock-hh') + " !== '--' && " + (T % 'tl-bubble') + " !== ''", 30000)
            r.append(pg.evaluate("[" + ', '.join(T % i for i in ['sb-time', 'clock-hh', 'clock-mm', 'tl-bubble']) + ", ...[...document.querySelectorAll('.tl-sun')].map((e) => e.title)]"))
            if q: r.append(pg.evaluate("Array.from({ length: 1440 }, (_, m) => { __city.ui.setTimeline(m / 60, false); return " + (T % 'tl-bubble') + " === new Date(m * 6e4).toISOString().slice(11, 16); }).filter((ok) => !ok).length"))
            ctx.close()
        check('D44 đồng hồ, thanh thời gian và màn chờ hiện đúng phút đang chạy, không sớm hay muộn một phút; giờ mặt trời mọc, lặn làm tròn đúng',
              r[0][1:4] == ['10', '45', '10:45'] and sorted(r[0][4:]) == ['Mặt trời lặn 17:22', 'Mặt trời mọc 06:31'] and r[1] == 0 and r[2][0] == '10:04', str(r))
        # màn chờ che kín thành phố nên trong lúc chờ không vẽ thành phố phía sau (đỡ tốn pin); bấm vào thì vẽ tiếp
        pg, logs, calls, wst = newpage(b, URL + '?q=low', viewport={'width': 1280, 'height': 800}); settle(pg, "document.getElementById('loading').classList.contains('ready')", 30000); pg.wait_for_timeout(500)
        N = "__city.renderer.info.render.frame"; r = []
        n0 = pg.evaluate(N); pg.wait_for_timeout(1000); r.append(pg.evaluate(N) - n0)
        GAP = "Math.abs(__city.weather.state.overcast - __city.weather.target.overcast)"   # số liệu thời tiết tới trong lúc nghỉ: vào thành phố là đúng ngay, không đổi dần trước mắt
        pg.evaluate("__city.weather.set('clear', true); __city.refreshWeather()"); settle(pg, GAP + ' > 0.05', 10000); r.append(pg.evaluate(GAP) > 0.05)
        r.append(pg.evaluate("() => { document.getElementById('sb-go').click(); return " + GAP + "; }") < 0.001)
        pg.wait_for_timeout(1500); n1 = pg.evaluate(N); pg.wait_for_timeout(1000); r.append(pg.evaluate(N) - n1)
        check('D42 màn chờ đứng yên thì không vẽ thành phố phía sau; bấm LÊN SÓNG thì vẽ lại, đúng thời tiết ngay', n0 > 0 and r[:3] == [0, True, True] and r[3] > 2 and not errs_of(logs), f'{n0} {r}'); pg.context.close()
        # giờ mặt trời mọc, lặn (src/sun.js) so với số của Đài quan sát Hải quân Mỹ (aa.usno.navy.mil, lấy ngày 26/12/2026): Hà Nội bốn mùa, TP. Hồ Chí Minh hai mùa
        USNO = [(21.0285, 105.8542, '2026-12-26', '06:31', '17:23'), (21.0285, 105.8542, '2026-06-21', '05:16', '18:41'), (21.0285, 105.8542, '2026-03-20', '06:01', '18:08'),
                (21.0285, 105.8542, '2026-09-23', '05:46', '17:52'), (10.7769, 106.7009, '2026-12-26', '06:09', '17:39'), (10.7769, 106.7009, '2026-06-21', '05:32', '18:18')]
        js = "import { solarTimes } from './src/sun.js'; console.log(JSON.stringify(JSON.parse(process.argv[1]).map(([la, lo, d]) => { const t = solarTimes(la, lo, ...d.split('-').map(Number), 7); return [t.sunrise * 60, t.sunset * 60]; })))"
        r = subprocess.run(['node', '--input-type=module', '-e', js, json.dumps(USNO)], cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=60)
        off = [round(m - int(u[:2]) * 60 - int(u[3:]), 1) for got, want in zip(json.loads(r.stdout or '[]'), USNO) for m, u in zip(got, want[3:])]
        check('D45 giờ mặt trời mọc, lặn lệch không quá 1,5 phút so với Đài quan sát Hải quân Mỹ (6 ngày mẫu, 12 mốc giờ)', len(off) == 12 and all(abs(x) <= 1.5 for x in off), str(off) + r.stderr[-200:])
        # dựng thành phố thành từng đoạn ngắn: trên máy chậm (giả lập CPU chậm 4 lần) phần dựng chia thành ít nhất 10 đoạn (đo 28/12/2026: 12–24; trước khi chia: 6–7)
        # và ba đoạn dài nhất cộng lại chưa tới 68% tổng thời gian đứng (đo: 49–63%; trước khi chia: 67–89%).
        # Không đo riêng đoạn dài nhất so với thời gian dựng: số đó dao động theo sức máy, trên máy chạy pin lúc đạt lúc trượt với cùng một bản
        ctx = b.new_context(viewport={'width': 1280, 'height': 800}); pg = ctx.new_page(); pg.route('https://api.open-meteo.com/**', lambda t: t.abort()); ctx.new_cdp_session(pg).send('Emulation.setCPUThrottlingRate', {'rate': 4})
        pg.add_init_script("""window.__lt = []; window.__st = {}; window.__rest = []; const sT = window.setTimeout; window.setTimeout = (f, ms, ...a) => { if (ms === 0) __rest.push(performance.now()); return sT(f, ms, ...a); }; new PerformanceObserver((l) => { for (const e of l.getEntries()) __lt.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] });
          addEventListener('DOMContentLoaded', () => { const e = document.getElementById('load-text'); new MutationObserver(() => { __st[e.textContent] ??= performance.now(); }).observe(e, { childList: true, characterData: true, subtree: true }); });""")
        pg.goto(URL + '?q=low'); settle(pg, "document.getElementById('loading').classList.contains('ready')", 120000); pg.wait_for_timeout(300)
        r = pg.evaluate("(() => { const z = __st['Chuẩn bị hình ảnh'], a = Math.min(...Object.values(__st)), L = __lt.filter((x) => x[0] < z && x[0] + x[1] > a).map((x) => x[1]).sort((p, q) => q - p), sum = (l) => l.reduce((p, q) => p + q, 0); return [Math.round(z - a), Math.round(L[0]), L.length, +(sum(L.slice(0, 3)) / sum(L)).toFixed(2)]; })()")
        check('D46 máy chậm: dựng thành phố thành từng đoạn ngắn, trang không đứng liền một mạch', r[2] >= 10 and r[3] < 0.68, f'dựng {r[0]} ms, đứng {r[2]} lần, dài nhất {r[1]} ms, ba lần dài nhất chiếm {r[3]}')
        # phần sau khi dựng xong (bản đồ nhỏ, bầu trời, shader, khung đầu) cũng có nhịp nghỉ xen giữa. Đếm thẳng số nhịp nghỉ (setTimeout 0), không đo giây: số này không đổi theo sức máy
        r = pg.evaluate("(() => { const a = __st['Thắp đèn'], z = __st['Sẵn sàng lên sóng']; return [__rest.filter((t) => t > a && t < z).length, __lt.filter((x) => x[0] + x[1] > a && x[0] < z).map((x) => Math.round(x[1]))]; })()")
        check('D47 máy chậm: các việc cuối lúc mở trang cũng chia đoạn, có nhịp nghỉ xen giữa', r[0] >= 4, f'{r[0]} nhịp nghỉ, các đoạn (ms): {r[1]}'); ctx.close()
    if part in ('all', 'M'):
        # ---------- M: điện thoại 390x844 ----------
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg.wait_for_timeout(2500); pg.screenshot(path=str(OUT / 'f_m_home.png'))
        check('M1 điện thoại: không tràn ngang', pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        home = pg.evaluate(f"[__city.rig.shot().dist, __city.rig.shot().polar, __city.PHONE_HOME.dist, __city.PHONE_HOME.polar, {SEEN_JS}]")
        check('M1b toàn cảnh điện thoại: dùng góc riêng, thấy >= 16 công trình giữa thanh nút và thanh thời gian', abs(home[0] - home[2]) < 0.5 and abs(home[1] - home[3]) < 0.01 and home[4] >= 16, str(home))
        s = pg.evaluate(SIGNS_JS)
        check('M1c toàn cảnh điện thoại: đủ biển tên sản phẩm, kể cả công trình ngoài khung hình (biển dạt vào mép), nằm gọn trong màn hình, không đè nhau', s[0] == s[1] and s[3:7] == [[], 0, [], []], str(s))
        offs = pg.evaluate("""() => [...document.querySelectorAll('button, input')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.id || e.className, r.left, r.right, r.top, r.bottom]; }).filter(a => a[1] < -1 || a[2] > innerWidth + 1 || a[3] < -1 || a[4] > innerHeight + 1)""")
        check('M2 mọi nút nằm trong màn hình', not offs, str(offs)[:400])
        small = pg.evaluate("""() => [...document.querySelectorAll('button')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.id || e.className || e.textContent.trim().slice(0, 12), Math.round(r.width), Math.round(r.height)]; }).filter(a => a[1] < 32 || a[2] < 32)""")
        check('M3 vùng chạm >= 32px', not small, str(small)[:400])
        pg.tap('#btn-wx'); pg.wait_for_timeout(400); pg.screenshot(path=str(OUT / 'f_m_weather.png'))
        r = pg.evaluate("(() => { const p = document.getElementById('wxpanel'); const b = p.getBoundingClientRect(); return [!p.hidden, b.left >= 0, b.right <= innerWidth + 1, b.top >= 0]; })()")
        check('M4 nút thời tiết trên điện thoại mở bảng thời tiết gọn trong màn hình', all(r), str(r)); pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.tap('#btn-wx'); pg.wait_for_timeout(200)
        pg.tap('#btn-about'); pg.wait_for_timeout(400)
        r = pg.evaluate("""() => { const b = document.getElementById('btn-about'), p = document.getElementById('about'), q = p.getBoundingClientRect();
          return [getComputedStyle(b.lastElementChild).display === 'none', !!(b.getAttribute('aria-label') || '').trim(), !p.hidden, q.left >= 0, q.right <= innerWidth + 1, q.top >= 0, q.bottom <= innerHeight + 1]; }""")
        check('M4b nút Giới thiệu chỉ còn biểu tượng (vẫn có tên cho trình đọc màn hình), bảng gọn trong màn hình', all(r), str(r))
        pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.tap('#btn-about'); pg.wait_for_timeout(200)
        # thẻ cư dân trên điện thoại: hàng nút trên cùng hết chỗ nên nút nằm ở cột bên phải; bảng gọn trong màn hình
        r = pg.evaluate("[getComputedStyle(document.getElementById('btn-resident')).display, getComputedStyle(document.getElementById('btn-resident-m')).display]")
        pg.tap('#btn-resident-m'); pg.wait_for_timeout(400)
        q = pg.evaluate("(() => { const p = document.getElementById('resident'), q = p.getBoundingClientRect(); return [!p.hidden, q.left >= 0, q.right <= innerWidth + 1, q.top >= 0, q.bottom <= innerHeight + 1]; })()")
        check('M4c thẻ cư dân trên điện thoại: nút ở cột bên phải, bảng gọn trong màn hình', r[0] == 'none' and r[1] != 'none' and all(q), f'{r} {q}')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        pg.tap('#btn-places'); pg.wait_for_timeout(300); pg.tap('#places .pitem[data-id="tttm"]'); pg.wait_for_timeout(500); pg.wait_for_function('!__city.rig.flying', timeout=90000); pg.wait_for_timeout(400)
        pg.screenshot(path=str(OUT / 'f_m_select.png'))
        check('M5 chọn trên điện thoại', pg.inner_text('#lt-name') == 'Trung tâm thương mại')
        bad = pg.evaluate(OVERLAP_JS); check('M6 390: khung giao diện không đè nhau (có thẻ)', not bad, str(bad))
        pg.evaluate("__city.byId.get('tttm').lot.products = [1, 2, 3, 4, 5].map((i) => ({ name: 'Sản phẩm ' + i, url: 'https://example.com/' + i })); __city.select('tttm', {fly:false})")
        pg.tap('.slot-more'); pg.wait_for_timeout(300)
        bad = pg.evaluate(OVERLAP_JS); check('M6b 390: thẻ có 5 sản phẩm đã mở rộng vẫn không đè khung khác', not bad and pg.evaluate("[...document.querySelectorAll('#lt-slot a')].filter((a) => !a.hidden).length") == 5, str(bad))
        pg.evaluate("delete __city.byId.get('tttm').lot.products; __city.select('tttm', {fly:false})")
        pg.evaluate("__city.startTour('news')"); pg.wait_for_timeout(500); pg.screenshot(path=str(OUT / 'f_m_tour.png'))
        bad = pg.evaluate(OVERLAP_JS); check('M7 390: không đè nhau khi phát bản tin', not bad, str(bad)); pg.evaluate("__city.stopTour(false)")
        pg.tap('#wx-seg [data-w="rain"]'); pg.wait_for_timeout(200); pg.tap('#tl-clock'); pg.wait_for_timeout(200)
        check('M8 bấm đồng hồ ở thanh thời gian để về trực tiếp', pg.evaluate("__city.state.mode") == 'live' and pg.evaluate("/^\\d\\d:\\d\\d$/.test(document.getElementById('tl-clock-time').textContent)"))
        pg.tap('#btn-home'); pg.wait_for_timeout(300); wait_still(pg); pg.wait_for_timeout(300)
        home = pg.evaluate(f"[__city.rig.shot().dist, __city.PHONE_HOME.dist, {SEEN_JS}]")
        check('M8b nút Về toàn cảnh trên điện thoại bay về góc riêng', abs(home[0] - home[1]) < 0.5 and home[2] >= 16, str(home))
        fit = pg.evaluate(FIT_JS)
        check('M8c góc máy từng công trình trên điện thoại: phần công trình nằm giữa thanh nút và thẻ thông tin trung bình >= 90%, công trình nào cũng >= 60%', fit[0] >= 0.9 and fit[1] >= 0.6, str(fit))
        for (w, h) in [(360, 740), (375, 667)]:
            pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(900)
            pg.evaluate("__city.view('ga-tau')"); pg.wait_for_timeout(500)
            bad = pg.evaluate(OVERLAP_JS); check(f'M9 {w}x{h}: không đè nhau, không tràn', not bad and pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), str(bad))
            pg.screenshot(path=str(OUT / f'f_m_{w}.png'))
        check('M10 không lỗi', not errs_of(logs), '\n'.join(errs_of(logs))[:500])
        pg.close()
        # đang phát bản tin: nút phát đổi chữ, hàng nút vẫn không chạm cột nút bên phải (trước khi sửa: đè nhau ở 360 và 375 px)
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro', viewport={'width': 360, 'height': 740}, device_scale_factor=2, is_mobile=True, has_touch=True)
        live = {}
        for w in (360, 375, 390, 412, 430, 600, 700):
            pg.set_viewport_size({'width': w, 'height': 740}); pg.evaluate("__city.startTour('news')"); pg.wait_for_timeout(500)
            live[w] = [pg.inner_text('#btn-tour').strip(), pg.evaluate(OVERLAP_JS)]
        check('M13 đang phát bản tin, rộng 360-700 px: các nút không đè nhau, nút ghi Đang phát', all(t.startswith('Đang phát') and not o for t, o in live.values()) and live[360][0] == 'Đang phát' and not errs_of(logs), str(live))
        pg.close()
        # màn chờ trên điện thoại: thẻ gọn trong chiều ngang, nút LÊN SÓNG nằm trong màn hình
        pg, logs, calls, wst = newpage(b, URL + '?q=low', viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        r = pg.evaluate("(() => { const c = document.querySelector('.sb-card').getBoundingClientRect(), g = document.getElementById('sb-go').getBoundingClientRect(); return [c.left >= 0 && c.right <= innerWidth + 1, g.bottom <= innerHeight, document.documentElement.scrollWidth <= innerWidth, !document.getElementById('sb-go').disabled]; })()")
        check('M11 màn chờ trên điện thoại gọn trong màn hình, nút LÊN SÓNG bấm được', all(r), str(r))
        pg.tap('#sb-go'); pg.wait_for_timeout(300)
        check('M12 chạm LÊN SÓNG trên điện thoại thì vào thành phố', pg.evaluate("document.getElementById('loading').classList.contains('done')") and not errs_of(logs))
        pg.close()
        # link chép thiếu, có dấu % thừa ở #mã: trang vẫn mở ra màn chờ như link không có mã; đổi #mã lúc đang xem cũng không lỗi, mã đúng (kể cả viết dạng %2D) vẫn mở được
        pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce', viewport={'width': 1280, 'height': 800}); r = []
        for bad in ['#truong-hoc%', '#%', '#%E0%A4%A']:
            pg.goto('about:blank'); pg.goto(URL + '?q=low&reduce' + bad); settle(pg, "document.getElementById('loading').classList.contains('ready')", 20000)
            r.append(pg.evaluate("document.getElementById('loading').classList.contains('ready') && window.__city !== undefined"))
        if all(r):
            pg.click('#sb-go'); pg.wait_for_timeout(200); pg.evaluate("location.hash = '#benh-vien%'"); pg.wait_for_timeout(200); r.append(pg.evaluate("__city.state.selected === null"))
            pg.evaluate("location.hash = '#truong%2Dhoc'"); settle(pg, "__city.state.selected", 3000); r.append(pg.evaluate("!!__city.state.selected && __city.state.selected.lot.id === 'truong-hoc'"))
        check('M14 link có dấu % thừa vẫn mở được trang; mã đúng vẫn mở đúng công trình', all(r) and not errs_of(logs), f'{r} {errs_of(logs)[:2]}')
        pg.close()
        # trình duyệt điện thoại thật chừa chỗ cho thanh địa chỉ nên trang thấp hơn nhiều so với M11 (844 px): lúc mở phải thấy đầu thẻ (có nút đổi ngôn ngữ, chạm được), câu nói AI viết phần lớn mã và nút LÊN SÓNG;
        # cuộn hết thì sản phẩm cuối nằm trên chân thẻ. Cả điện thoại nằm ngang. Cỡ thứ hai trở đi: đưa con trỏ vào nút như lúc vừa dựng xong
        bad = []
        for lg in ['vi', 'en']:
            pg, logs, calls, wst = newpage(b, URL + '?q=low&lang=' + lg, viewport={'width': 390, 'height': 664}, device_scale_factor=2, is_mobile=True, has_touch=True)
            for w, h in [(390, 664), (360, 640), (844, 340)]:
                if w != 390: pg.set_viewport_size({'width': w, 'height': h}); pg.evaluate("(() => { const g = document.getElementById('sb-go'); g.blur(); document.getElementById('loading').scrollTop = 0; g.focus(); })()")
                r = pg.evaluate("""(() => { const L = document.getElementById('loading'), box = (s) => document.querySelector(s).getBoundingClientRect(), a = box('.sb-head .lang'), g = box('#sb-go'), I = document.getElementById('sb-intro');
                  const out = { cuộn: L.scrollTop, đầu: Math.round(box('.sb-head').top), ngôn_ngữ: !!document.elementFromPoint((a.left + a.right) / 2, (a.top + a.bottom) / 2)?.closest('.lang'), nút: g.top >= 0 && g.bottom <= innerHeight, ai: I.getClientRects().length > 0 && I.innerText.includes('AI') };
                  L.scrollTop = 1e4; out.cuối = box('#sb-list .sb-seg:last-child').bottom <= box('.sb-foot').top + 1 && box('.sb-foot').bottom <= innerHeight + 1; L.scrollTop = 0; return out; })()""")
                if r['cuộn'] or r['đầu'] < 0 or not (r['ngôn_ngữ'] and r['nút'] and r['ai'] and r['cuối']): bad.append(f'{lg} {w}x{h}: {r}')
            bad += errs_of(logs); pg.context.close()
        check('M15 màn chờ ở chiều cao thật của điện thoại, đứng và nằm ngang, hai ngôn ngữ: thấy đầu thẻ, nút đổi ngôn ngữ, câu nói về AI và nút LÊN SÓNG; cuộn tới được sản phẩm cuối', not bad, '; '.join(bad)[:700])
        # dòng hướng dẫn ở dưới không nằm dưới bản đồ nhỏ, thanh thời gian; có chuột thì đủ bốn câu khi còn chỗ, máy cảm ứng không nói chuột phải, cuộn
        bad = []
        for lg in ['vi', 'en']:
            for touch in [False, True]:
                pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce&nointro&lang=' + lg, viewport={'width': 1440, 'height': 800}, **({'is_mobile': True, 'has_touch': True} if touch else {}))
                for w, h in ([(844, 390), (1024, 768)] if touch else [(1440, 800), (1280, 800), (1279, 800), (1100, 800), (1024, 768), (901, 800), (900, 800), (800, 800), (681, 800)]):
                    pg.set_viewport_size({'width': w, 'height': h})   # hiện và đo trong cùng một lượt: trang tự ẩn dòng này sau 10 giây
                    r = pg.evaluate("""(() => { __city.ui.hint(true); const H = document.getElementById('hint').getBoundingClientRect(), hit = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return H.left < r.right && H.right > r.left && H.top < r.bottom && H.bottom > r.top; };
                      return [H.width > 0 && H.left >= 0 && H.right <= innerWidth, hit('minimap') || hit('timeline'), [...document.querySelectorAll('#hint > span')].filter((e) => e.getClientRects().length).length]; })()""")
                    if not r[0] or r[1] or r[2] != (4 if w >= 1280 and not touch else 2): bad.append(f"{lg} {'chạm' if touch else 'chuột'} {w}: {r}")
                pg.context.close()
        check('M16 dòng hướng dẫn không nằm dưới bản đồ nhỏ; cửa sổ hẹp và máy cảm ứng chỉ còn hai câu chính', not bad, '; '.join(bad)[:700])
        # xoay máy trong lúc thành phố đang dựng: camera phải theo đúng tỉ lệ màn hình mới (trước khi sửa: thành phố bị bóp méo tới lần xoay sau)
        r = []
        for w, h in [(390, 844), (844, 390)]:
            ctx = b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True); pg = ctx.new_page(); pg.route('https://api.open-meteo.com/**', lambda t: t.abort()); pg.goto(URL + '?q=low&nointro', wait_until='commit')
            pg.wait_for_function("document.getElementById('load-text')?.textContent === 'Dựng công trình'", polling=5, timeout=60000); pg.set_viewport_size({'width': h, 'height': w}); early = pg.evaluate("typeof __city === 'undefined'")
            pg.wait_for_function('window.__city !== undefined', timeout=180000); pg.wait_for_timeout(300)
            r.append([early] + pg.evaluate("[+__city.camera.aspect.toFixed(2), +(innerWidth / innerHeight).toFixed(2), __city.renderer.domElement.width / innerWidth === __city.renderer.domElement.height / innerHeight]")); ctx.close()
        check('M17 xoay điện thoại lúc trang đang dựng: thành phố không bị méo', all(x[0] and x[1] == x[2] and x[3] for x in r), str(r))
    if part in ('all', 'E'):
        # ---------- E: bản tiếng Anh (?lang=en) ----------
        # chữ tiếng Việt còn sót ở bất kỳ đâu trên trang, kể cả phần đang ẩn, nhãn cho trình đọc màn hình và chú thích khi rê chuột;
        # được phép: tên riêng Cờ Chill, nút "Tiếng Việt". Bỏ qua các nút bản tin (ẩn hẳn trong bản tiếng Anh)
        LEFT_JS = """() => { const vi = /[À-ÃÈ-ÊÌÍÒ-ÕÙÚÝà-ãè-êìíò-õùúýĂăĐđĨĩŨũƠơƯưẠ-ỹ]/, ok = (s) => s.replaceAll('Cờ Chill', '').replaceAll('Tiếng Việt', ''), bad = new Set();
          const skip = (e) => e.closest('script, style, #btn-tour, #key-b');
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (!skip(n.parentElement) && vi.test(ok(n.nodeValue))) bad.add(n.nodeValue.trim()); }
          for (const a of ['aria-label', 'title', 'aria-valuetext', 'alt']) for (const e of document.querySelectorAll('body [' + a + ']')) if (!skip(e) && vi.test(ok(e.getAttribute(a)))) bad.add(a + '=' + e.getAttribute(a));
          return [...bad]; }"""
        EN_URLS = {'Cờ Chill': 'https://cochill.vn/?lang=en', 'Quote Sim': 'https://quote-sim.onrender.com/', 'Science Lab': 'https://science-phenomenons.onrender.com/?lang=en',
                   'Combina': 'https://combina-m17o.onrender.com/?lang=en', 'Dual Face': 'https://thanhtq2701-alt.github.io/dualface/?lang=en', 'The Oval': 'https://thanhtq2701-alt.github.io/the-oval/?lang=en'}
        pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce&lang=en', viewport={'width': 1280, 'height': 800})
        r = pg.evaluate("[document.documentElement.lang, getComputedStyle(document.querySelector('.sb-card')).visibility, document.getElementById('sb-name').textContent, document.getElementById('sb-intro').textContent.includes('AI tools wrote most of the code'), document.querySelectorAll('#sb-list .sb-seg').length]")
        check('E1 ?lang=en: màn chờ tiếng Anh, đủ sản phẩm, nói rõ AI viết phần lớn mã', r == ['en', 'visible', 'Thanh Tran', True, len(EN_URLS)], str(r))
        left = pg.evaluate(LEFT_JS)
        # hai lần bấm tới mỗi sản phẩm: một dòng trên màn chờ, rồi nút "Open …"
        two = {}
        pg.click('#sb-list .sb-seg'); pg.wait_for_timeout(200); left += pg.evaluate(LEFT_JS)
        two['Cờ Chill'] = pg.evaluate("[...document.querySelectorAll('#lt-slot a')].map((a) => [a.textContent, a.href])")
        for name in list(EN_URLS)[1:]:
            pg.evaluate("(n) => __city.select([...__city.pickables].find((p) => p.lot.products.some((q) => q.name === n)).lot.id, { fly: false })", name)
            two[name] = pg.evaluate("[...document.querySelectorAll('#lt-slot a')].map((a) => [a.textContent, a.href])"); left += pg.evaluate(LEFT_JS)
        bad = [n for n, u in EN_URLS.items() if ['Open ' + n, u] not in two[n]]
        rows = pg.evaluate("[...document.querySelectorAll('#sb-list .sb-seg')].map((e) => [e.querySelector('b').textContent, __city.byId.get(e.dataset.go).lot.products.map((q) => q.name)]).filter(([n, l]) => !l.includes(n)).length")
        check('E2 mỗi sản phẩm tới được trong hai lần bấm, đúng link bản tiếng Anh', not bad and rows == 0, str(bad))
        r = pg.evaluate("""() => { const c = __city, seen = {}; seen.places = c.pickables.length; seen.markers = document.querySelectorAll('#markers .mk').length; seen.dots = c.ui.mm.lots.length; seen.list = document.querySelectorAll('#places .pitem').length;
          seen.head = document.querySelector('.brand p').textContent.trim(); seen.tour = getComputedStyle(document.getElementById('btn-tour')).display; return seen; }""")
        check('E3 chỉ 5 công trình có sản phẩm bấm được, danh sách mỗi sản phẩm một dòng; đầu trang ghi 6 projects; không có nút bản tin', r == {'places': 5, 'markers': 5, 'dots': 5, 'list': 6, 'head': '6 projects', 'tour': 'none'}, str(r))
        # người đọc tiếng Anh cần biết sản phẩm là gì, không phải toà nhà: thẻ, danh sách và bảng Giới thiệu nêu tên sản phẩm kèm câu giới thiệu
        r = pg.evaluate("""() => { const t = (e) => e.textContent.trim(), prods = __city.pickables.flatMap((p) => p.lot.products.map((q) => [p, q])), bad = [];
          for (const [p, q] of prods) { __city.select(p.lot.id, { fly: false }); const name = t(document.getElementById('lt-name')), desc = t(document.getElementById('lt-desc')), top = t(document.getElementById('lt-cat'));
            if (!name.includes(q.name) || !desc.includes(q.about) || top !== p.lot.name || t(document.getElementById('lt-idx'))) bad.push(['thẻ', q.name, top, name, desc]);
            for (const id of ['places', 'about']) if (![...document.querySelectorAll('#' + id + ' .pitem')].some((e) => t(e).includes(q.name) && t(e).includes(q.about))) bad.push([id, q.name]); }
          return bad; }""")
        check('E11 thẻ, danh sách và bảng Giới thiệu nêu tên sản phẩm kèm câu giới thiệu', not r, str(r)[:500])
        pg.keyboard.press('b'); r = [pg.evaluate("__city.tour.on")]; pg.evaluate("location.hash = '#ban-tin-' + __city.NEWS.date"); pg.wait_for_timeout(200); r.append(pg.evaluate("__city.tour.on"))
        check('E4 phím B và link bản tin không mở bản tin trong bản tiếng Anh', r == [False, False], str(r))
        # đi qua mọi trạng thái có chữ: từng bảng, thẻ cư dân bấm xoá, chuyến bay, mô phỏng, giờ và thời tiết các kiểu, mọi mã thời tiết, lỗi mạng
        for i in ['btn-places', 'btn-about', 'btn-resident', 'btn-settings', 'btn-loc']:
            pg.evaluate("(i) => document.getElementById(i).click()", i); left += pg.evaluate(LEFT_JS)
            if i == 'btn-resident': pg.evaluate("document.getElementById('rs-clear').click()"); left += pg.evaluate(LEFT_JS)
        left += pg.evaluate("""async (scan) => { const f = eval(scan), out = [], c = __city, nap = (ms) => new Promise((r) => setTimeout(r, ms)), see = async () => { await nap(90); out.push(...f()); };
          c.startTour('city'); await see(); c.ui.h.tourPause(); await see(); c.rig.onUserInput(); c.goStep(1); await see(); c.goStep(c.tour.steps.length - 1); await see(); c.ui.h.tourNext(); await see();
          c.toSim(); for (const h of [2, 6, 9, 12, 15, 18, 21]) { c.setHour(h); await see(); } for (const k of ['clear', 'cloudy', 'rain', 'storm', 'fog']) { c.setWeather(k, true); await see(); }
          c.ui.h.timePlay(); await see(); c.ui.h.timePlay(); for (const q of ['auto', 'high', 'medium', 'low']) { c.ui.setQuality(q, q, { high: 'Cao', medium: 'Vừa', low: 'Thấp', auto: 'Vừa' }[q], 0.85); await see(); }
          for (const b of document.querySelectorAll('#loc-list button')) { b.click(); await see(); }
          c.ui.h.clearVisits(); await see(); await nap(300);
          if (c.state.wx) for (const code of [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 97, 99, 42]) { c.state.wx.code = code; c.state.wx.windKmh = code; c.state.wx.windDir = code * 13; c.ui.renderWeather({ wx: c.state.wx, status: 'stale', loc: c.state.loc }); await see(); }
          return out; }""", LEFT_JS)
        wst['mode'] = 'fail'; pg.evaluate("(async () => { __city.state.wx = null; await __city.refreshWeather(); })()"); pg.wait_for_timeout(400); left += pg.evaluate(LEFT_JS)
        check('E5 không còn chữ tiếng Việt ở mọi bảng, thẻ, thông báo, kiểu thời tiết, lỗi mạng', not left, '; '.join(sorted(set(left)))[:400])
        q = pg.evaluate("[...document.querySelectorAll('#q-seg button')].map((b) => b.textContent)")
        check('E5b không có lỗi trang; các mức hình ảnh là tiếng Anh', q == ['Auto', 'High', 'Medium', 'Low'] and not errs_of(logs), f'{q} {errs_of(logs)}'[:300]); pg.context.close()
        # giờ làm việc ở Mỹ là đêm ở Hà Nội: vào thành phố lúc trời tối thì có lời nhắc kéo thanh thời gian; ban ngày, ?sim và bản tiếng Việt thì không. Chỉ giữ cố định ngày giờ của trang, bộ đếm vẫn chạy
        r = {}
        for k, at, q in [('đêm', '2026-12-26T18:00:00Z', '&lang=en'), ('ngày', '2026-12-26T05:00:00Z', '&lang=en'), ('đêm sim', '2026-12-26T18:00:00Z', '&lang=en&sim'), ('đêm vi', '2026-12-26T18:00:00Z', '')]:
            ctx = b.new_context(viewport={'width': 1280, 'height': 800}); pg = ctx.new_page(); pg.clock.set_fixed_time(at); pg.route('https://api.open-meteo.com/**', lambda t: t.fulfill(status=200, body=FIX, headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'}))
            pg.goto(URL + '?q=low&reduce&nointro' + q); pg.wait_for_function('window.__city !== undefined', timeout=120000); r[k] = pg.text_content('#toast'); ctx.close()
        check('E12 vào thành phố lúc Hà Nội là đêm: bản tiếng Anh nhắc kéo thanh thời gian để xem ban ngày', 'night in Hanoi' in r['đêm'] and not any('night' in r[k] or 'ban đêm' in r[k] for k in ['ngày', 'đêm sim', 'đêm vi']), str(r))
        # bàn phím từ màn chờ: Tab tới dòng đầu, Enter, con trỏ tới thẳng nút Open
        pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce&lang=en', viewport={'width': 1280, 'height': 800})
        pg.focus('#sb-list .sb-seg'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
        r = [pg.evaluate("document.activeElement.textContent")]
        # nút đổi ngôn ngữ giữ tham số khác và #mã đang mở; quay lại tiếng Việt thì đủ 29 công trình
        pg.evaluate("__city.select('truong-hoc', { fly: false })"); pg.click('#brand .lang'); pg.wait_for_function("window.__city !== undefined && document.documentElement.lang === 'vi'", timeout=120000)
        r += pg.evaluate("[location.search.includes('lang'), location.search.includes('q=low'), location.hash, __city.pickables.length, document.querySelector('#brand .lang').textContent]")
        check('E6 bàn phím: chọn dự án thì con trỏ tới nút Open; nút đổi ngôn ngữ giữ tham số và #mã', r == ['Open Cờ Chill', False, True, '#truong-hoc', 29, 'English'], str(r))
        # dấu đã có ở bản tiếng Việt không bị bản tiếng Anh xoá mất
        pg.evaluate("__city.select('benh-vien', { fly: false })"); pg.goto(URL + '?q=low&reduce&nointro&lang=en'); pg.wait_for_function('window.__city !== undefined', timeout=120000)
        pg.evaluate("__city.select('khu-lam-viec', { fly: false })"); r = pg.evaluate("[Object.keys(JSON.parse(localStorage.getItem('tc.visits'))).sort().join(), Object.keys(__city.ui.visits).length]")
        check('E7 thẻ cư dân: dấu ở bản tiếng Việt vẫn còn sau khi dùng bản tiếng Anh', r == ['benh-vien,khu-lam-viec,quang-truong,truong-hoc', 3], str(r))
        # giá trị lạ của lang thì là tiếng Việt
        r = []
        for q in ['?lang=fr', '?lang=EN', '?lang=', '?lang=vi', '']:
            pg.goto(URL + q); pg.wait_for_function("document.documentElement.classList.contains('lang-ready')", timeout=60000); r.append(pg.evaluate("[document.documentElement.lang, document.getElementById('btn-places').textContent.trim()]"))
        check('E8 lang lạ, viết hoa, rỗng, vi, không có: đều là tiếng Việt', all(x == ['vi', 'Các điểm'] for x in r), str(r)); pg.context.close()
        # chữ tiếng Anh không làm các nút đè nhau, tràn màn hình; mở thẻ dài nhất (Trường học có hai sản phẩm); chạy cả tiếng Việt vì có thêm nút đổi ngôn ngữ
        bad = []
        for lg in ['en', 'vi']:
            pg, logs, calls, wst = newpage(b, URL + '?q=low&reduce&nointro&lang=' + lg, viewport={'width': 1440, 'height': 900})
            for w, h in [(1440, 900), (1180, 800), (900, 800), (720, 800), (700, 800), (681, 800), (390, 844), (375, 667), (360, 740)]:
                pg.set_viewport_size({'width': w, 'height': h}); pg.evaluate("__city.ui.hidePlace()"); pg.wait_for_timeout(120)
                bad += [f'{lg} {w}: {x}' for x in pg.evaluate(OVERLAP_JS)]
                pg.evaluate("__city.select('truong-hoc', { fly: false })"); pg.wait_for_timeout(120); bad += [f'{lg} {w} thẻ: {x}' for x in pg.evaluate(OVERLAP_JS)]
                if pg.evaluate("document.documentElement.scrollWidth > innerWidth"): bad.append(f'{lg} {w}: tràn ngang')
            pg.context.close()
        check('E9 hai ngôn ngữ, 9 cỡ màn hình 360–1440 px: không nút nào đè nhau hay ra ngoài', not bad, '; '.join(bad)[:400])
        pg, logs, calls, wst = newpage(b, URL + '?q=low&lang=en', viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        r = pg.evaluate("(() => { const c = document.querySelector('.sb-card').getBoundingClientRect(), g = document.getElementById('sb-go').getBoundingClientRect(); return [c.left >= 0 && c.right <= innerWidth + 1, c.top >= 0, g.bottom <= innerHeight, [...document.querySelectorAll('.sb-card *')].every((e) => e.scrollWidth <= e.clientWidth + 1 || !e.clientWidth)]; })()")
        check('E10 màn chờ tiếng Anh trên điện thoại gọn trong màn hình', all(r), str(r)); pg.context.close()
        # tiêu đề, mô tả tiếng Anh: Google chạy mã nên đọc được ở ?lang=en; Facebook, LinkedIn chỉ đọc HTML gốc nên có trang nhỏ en/index.html mang sẵn thẻ tiếng Anh rồi chuyển sang bản tiếng Anh
        HEAD = "(() => { const m = (k) => (document.querySelector(`meta[name=\"${k}\"], meta[property=\"${k}\"]`) || {}).content || ''; return { lang: document.documentElement.lang, title: document.title, desc: m('description'), ot: m('og:title'), od: m('og:description'), url: m('og:url'), loc: m('og:locale'), img: m('og:image'), card: m('twitter:card') }; })()"
        SIX = ['Cờ Chill', 'Science Lab', 'Combina', 'Dual Face', 'The Oval', 'Quote Sim']; ok = lambda d: 'student' in d and all(n in d for n in SIX) and len(d) <= 160
        pg, logs, calls, wst = newpage(b, URL + '?q=low&nointro&lang=en', viewport={'width': 1280, 'height': 800}); full = pg.evaluate(HEAD); pg.context.close()
        ctx = b.new_context(java_script_enabled=False); pg = ctx.new_page(); EURL = URL.replace('index.html', 'en/index.html'); raw = {}
        if (ROOT / 'dist' / 'en' / 'index.html').exists(): pg.goto(EURL); raw = {**pg.evaluate(HEAD), 'link': pg.get_attribute('a', 'href')}
        ctx.close(); went = ''
        if raw: pg, logs, calls, wst = newpage(b, EURL + '?q=low&nointro#truong-hoc', viewport={'width': 1280, 'height': 800}); went = [pg.url.split('/dist/')[-1], pg.evaluate("[document.documentElement.lang, __city.state.selected && __city.state.selected.lot.id]")]; pg.context.close()
        check('E13 tiêu đề, mô tả tiếng Anh ở ?lang=en và ở trang chia sẻ /en/ (đọc được khi không chạy mã); mở /en/ thì tới bản tiếng Anh, giữ tham số và #mã',
              ok(full['desc']) and 'Thanh Tran' in full['title'] and bool(raw) and raw['lang'] == 'en' and raw['title'] == raw['ot'] == full['title'] and raw['desc'] == raw['od'] == full['desc'] and raw['loc'] == 'en_US'
              and raw['url'].endswith('.com/en/') and raw['img'].endswith('.com/preview.jpg') and raw['card'] == 'summary_large_image' and raw['link'] == '../?lang=en' and went == ['index.html?q=low&nointro=&lang=en#truong-hoc', ['en', 'truong-hoc']], f'{full} | {raw} | {went}'[:900])
    b.close()
    if part in ('all', 'N'):
        # ---------- N: máy không có WebGL ----------
        b2 = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--disable-3d-apis', '--disable-gpu'])
        pg = b2.new_page(viewport={'width': 1280, 'height': 800}); logs = []
        pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        pg.goto(URL); pg.wait_for_timeout(2500)
        n = pg.evaluate("[document.getElementById('nogl').hidden, document.querySelectorAll('#nogl-list .pitem').length]")
        check('N1 không WebGL → hiện danh sách 29 công trình', n == [False, 29], str(n))
        ab = pg.evaluate("""() => { const a = document.querySelector('#nogl > .about'); if (!a) return null;
          return [a.previousElementSibling && a.previousElementSibling.id, a.querySelectorAll('a.pitem').length, [...a.querySelectorAll('a')].every(x => /^(https?:\\/\\/|mailto:)/.test(x.getAttribute('href') || ''))]; }""")
        check('N1b không WebGL vẫn có khối Giới thiệu dưới danh sách, liên kết an toàn', ab is not None and ab[0] == 'nogl-list' and ab[1] > 0 and ab[2], str(ab))
        pg.screenshot(path=str(OUT / 'f_nogl.png')); check('N2 không lỗi', not logs, str(logs)[:300])
        # các sản phẩm đứng đầu danh sách, đi hết bằng phím Tab, không dừng ở nút nào của bản đồ đang bị che; cả hai ngôn ngữ
        r = []
        for q, first, n in [('', 'Mở Cờ Chill', 29), ('?lang=en', 'Open Cờ Chill', 0)]:
            pg.goto(URL + q); pg.wait_for_function("!document.getElementById('nogl').hidden"); stops = []
            for _ in range(7):
                pg.keyboard.press('Tab'); stops.append(pg.evaluate("document.activeElement.textContent.trim()"))
            r.append([stops[1] == first, all(s.startswith(first.split()[0] + ' ') for s in stops[1:]), len(set(stops)) == 7, pg.evaluate("document.querySelectorAll('#nogl-list .pitem').length") == n])
        left = pg.evaluate("document.getElementById('nogl').innerText.replaceAll('Cờ Chill', '').replaceAll('Tiếng Việt', '')")
        check('N3 không WebGL: 6 sản phẩm đứng đầu, Tab đi thẳng qua từng cái, hai ngôn ngữ', all(all(x) for x in r) and not any(ord(c) > 0x1EA0 and ord(c) < 0x1EFA or c in 'ăâđêôơưĂÂĐÊÔƠƯ' for c in left), str(r))
        pg.screenshot(path=str(OUT / 'f_nogl_en.png')); b2.close()
fails = [r for r in R if not r[1]]
print(f'\n== {len(R) - len(fails)}/{len(R)} PASS ==')
for f in fails: print('FAIL', f[0], f[2])
sys.exit(1 if fails or not R else 0)   # có bài hỏng, hoặc gõ sai tên phần nên không chạy bài nào: mã lỗi 1
