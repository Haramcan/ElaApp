#!/usr/bin/env python3
"""Exports the web version and rewrites it so it runs from any folder (e.g. as a claude.ai artifact).
Usage: python3 2512/scripts/build-web-artifact.py  ->  2512/dist-artifact/"""
import glob, os, shutil, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'dist-artifact')
subprocess.run(['npx', 'expo', 'export', '--platform', 'web', '--output-dir', 'dist'], cwd=ROOT, check=True)
shutil.rmtree(OUT, ignore_errors=True)
shutil.copytree(os.path.join(ROOT, 'dist'), OUT)
os.chdir(OUT)
if os.path.exists('metadata.json'):
    os.remove('metadata.json')
# names starting with "_" are reserved by the artifact host
os.rename('_expo', 'app-files')
js_dir = 'app-files/static/js/web'
ren = {}
for name in os.listdir(js_dir):
    if name.startswith('_'):
        ren[name] = 'r-' + name.lstrip('_')
        os.rename(os.path.join(js_dir, name), os.path.join(js_dir, ren[name]))
for p in glob.glob(js_dir + '/*.js') + ['index.html']:
    s = open(p, encoding='utf-8').read()
    s = s.replace('"/_expo/static/js/web/', '"./app-files/static/js/web/').replace('"/assets/', '"./assets/')
    for old, new in ren.items():
        s = s.replace('js/web/' + old, 'js/web/' + new)
    if p == 'index.html':
        s = s.replace('<html lang="en">', '<html lang="de">')
        s = s.replace('<title>2512</title>', '''<title>2512</title>
    <meta name="claude:search" content="Web-Vorschau der Pärchen-App 2512: ein Fotoalbum für gemeinsame Erinnerungen, Dates und Treffen mit Zeitstrahl, Bucketlist, Zeitkapseln und Frage des Tages. Ruhiges Design mit Serifenschrift auf warmem Papier-Weiß. Ähnlich einem digitalen Fotoalbum oder Paar-Tagebuch.">
    <script>
      // relative files keep working via <base>; the router then starts on "/" whatever path the page is served at
      (function () {
        var dir = location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '');
        document.write('<base href="' + dir + '">');
        try { history.replaceState(null, '', '/'); } catch (e) {}
      })();
    </script>''')
        s = s.replace('</style>', '''      /* on wide screens show the app in phone width */
      @media (min-width: 620px) {
        body { background: #e7e0d8; }
        #root { max-width: 430px; margin: 0 auto; box-shadow: 0 0 40px rgba(0, 0, 0, 0.12); }
      }
      @media (min-width: 620px) and (prefers-color-scheme: dark) {
        body { background: #0d0b0c; }
      }
    </style>''', 1)
        s = s.replace('src="/app-files/', 'src="./app-files/').replace('src="./_expo/', 'src="./app-files/')
    open(p, 'w', encoding='utf-8').write(s)
print('web artifact ready:', OUT)
