"""Pack the three-preset stills viewer for offline use with Python 3."""
import base64
import json
from pathlib import Path
import sys

source = Path(__file__).resolve().parents[1] / 'comparison'
scenes = json.loads((source / 'scenes.json').read_text(encoding='utf-8'))
images = {}
for _, _, _, left, right, classic in scenes:
    for name in (left, right, classic):
        if name in images:
            continue
        suffix, mime = ('jpg', 'jpeg') if name == 'orig' else ('webp', 'webp')
        frame = source / 'frames' / (name + '.' + suffix)
        images[name] = f'data:image/{mime};base64,' + base64.b64encode(frame.read_bytes()).decode('ascii')
template = (source / 'viewer.template.html').read_text(encoding='utf-8')
page = template.replace('=DATA;', '=' + json.dumps(scenes, ensure_ascii=False) + ';')
page = page.replace('=IMAGES;', '=' + json.dumps(images) + ';')
target = Path(sys.argv[1] if len(sys.argv)>1 else 'Night-Street-Compare-v080.html')
target.write_bytes(page.encode('utf-8'))
print(target, target.stat().st_size)
