import sys, time
from playwright.sync_api import sync_playwright
import os
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(parents=True, exist_ok=True)
CHROME = os.environ.get('CHROME') or None   # để trống: dùng Chromium của Playwright
base = (ROOT / 'dist' / 'index.html').as_uri() + '?q=high&nointro'
shots = [
  ('v_day',    "__city.setWeather('clear',true); __city.setHour(15.5); __city.view(null)"),
  ('v_cloudy', "__city.setWeather('cloudy',true); __city.setHour(11); __city.view(null)"),
  ('v_rain',   "__city.setWeather('rain',true); __city.setHour(14); __city.view('tttm')"),
  ('v_storm',  "__city.setWeather('storm',true); __city.setHour(16); __city.view(null)"),
  ('v_fog',    "__city.setWeather('fog',true); __city.setHour(8); __city.view('quang-truong')"),
  ('v_sunset', "__city.setWeather('clear',true); __city.setHour(17.7); __city.view(null)"),
  ('v_dawn',   "__city.setWeather('clear',true); __city.setHour(6.3); __city.view('ben-cang')"),
  ('v_night',  "__city.setWeather('clear',true); __city.setHour(21.5); __city.view(null)"),
]
only = sys.argv[1:]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1440, 'height': 900})
    logs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
    pg.goto(base); pg.wait_for_function('window.__city !== undefined', timeout=120000); pg.wait_for_timeout(1000)
    t0=time.time(); f0 = pg.evaluate('__city.renderer.info.render.frame'); pg.wait_for_timeout(3000); f1 = pg.evaluate('__city.renderer.info.render.frame'); print('fps(headless, high)', round((f1-f0)/(time.time()-t0),2))
    for name, js in shots:
        if only and name not in only: continue
        pg.evaluate(js); pg.wait_for_timeout(2600); pg.screenshot(path=str(OUT / (name + '.png'))); print('shot', name)
    print('\n'.join(l for l in logs if 'GPU stall' not in l and 'parallel_shader' not in l)[:3000])
    b.close()
