"""V5.69.1 · Subir la versión de PIDE TU TEMA antes de publicar.

Uso:
    python3 bump_version.py 5.69.1     # versión explícita
    python3 bump_version.py            # sube el último número (5.69.1 -> 5.69.2)

Actualiza en un solo paso:
  - app.js            APP_VERSION="..."
  - service-worker.js const VERSION='...'  y  app.js?v=...
  - index.html        app.js?v=...
Al cambiar el Service Worker, los celulares detectan la nueva versión y
muestran "🔄 Nueva versión disponible · ACTUALIZAR AHORA".
"""
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
APP = ROOT / "app.js"
SW = ROOT / "service-worker.js"
INDEX = ROOT / "index.html"


def fail(msg):
    print("ERROR:", msg)
    print("No se modifico ningun archivo.")
    sys.exit(1)


for f in (APP, SW, INDEX):
    if not f.exists():
        fail(f"No existe {f.name}")

app, sw, idx = (f.read_text(encoding="utf-8") for f in (APP, SW, INDEX))

m = re.search(r'APP_VERSION="([0-9.]+)"', app)
if not m:
    fail('No encontre APP_VERSION="..." en app.js')
old = m.group(1)

if len(sys.argv) > 1:
    new = sys.argv[1].strip()
    if not re.fullmatch(r"\d+(\.\d+){1,3}", new):
        fail("Version invalida. Ejemplo: 5.69.1")
else:
    parts = old.split(".")
    parts[-1] = str(int(parts[-1]) + 1)
    new = ".".join(parts)

if new == old:
    fail(f"La version ya es {old}")

changes = {
    APP: [(r'APP_VERSION="[0-9.]+"', f'APP_VERSION="{new}"')],
    SW: [(r"const VERSION='[0-9.]+'", f"const VERSION='{new}'"),
         (r"app\.js\?v=[0-9.]+", f"app.js?v={new}")],
    INDEX: [(r"app\.js\?v=[0-9.]+", f"app.js?v={new}")],
}
texts = {APP: app, SW: sw, INDEX: idx}

for f, rules in changes.items():
    for pat, rep in rules:
        if not re.search(pat, texts[f]):
            fail(f"{f.name}: no encontre el patron {pat}")
        texts[f] = re.sub(pat, rep, texts[f])

for f, t in texts.items():
    f.write_text(t, encoding="utf-8")

for f in (APP, SW):
    if subprocess.run(["node", "--check", str(f)]).returncode != 0:
        for g, t in ((APP, app), (SW, sw), (INDEX, idx)):
            g.write_text(t, encoding="utf-8")
        fail(f"Sintaxis invalida en {f.name}; se restauraron los archivos.")

print(f"OK: version {old} -> {new}")
print("Archivos: app.js, service-worker.js, index.html")
