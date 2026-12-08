"""Capture the three.js scene frame by frame in headless Chrome. python3 capture.py [t_from t_to | --still t out.png]"""
import sys, os, base64, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
FPS, DUR = 30, 5.0
Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=HERE)
Handler.log_message = lambda *a: None
srv = socketserver.TCPServer(('127.0.0.1', 0), Handler); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1080, 'height': 1920})
    pg.on('console', lambda m: print('console:', m.text) if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: print('pageerror:', e))
    pg.goto(f'http://127.0.0.1:{port}/scene.html'); pg.wait_for_function("document.title === 'ready'", timeout=120000)
    def grab(t, out):
        pg.evaluate(f'window.renderAt({t})')
        data = pg.evaluate("document.querySelector('canvas').toDataURL('image/png')")
        open(out, 'wb').write(base64.b64decode(data.split(',')[1]))
    if '--still' in sys.argv:
        i = sys.argv.index('--still'); grab(float(sys.argv[i + 1]), sys.argv[i + 2])
    else:
        os.makedirs('frames', exist_ok=True)
        f0 = int(float(sys.argv[1]) * FPS) if len(sys.argv) > 2 else 0; f1 = int(float(sys.argv[2]) * FPS) if len(sys.argv) > 2 else int(DUR * FPS)
        for f in range(f0, f1):
            out = f'frames/f_{f:04d}.png'
            if not os.path.exists(out): grab(f / FPS, out)
    b.close()
srv.shutdown()
