"""Inline all the scripts, CSS and portraits. No build dependencies."""
from pathlib import Path
import base64, json, re, sys
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text(encoding='utf-8')
portraits={p.stem:'data:image/png;base64,'+base64.b64encode(p.read_bytes()).decode() for p in sorted((root/'assets/portrait').glob('*.png'))}
def script(m):
    name=m.group(1)
    source=(root/name).read_text(encoding='utf-8')
    if name=='lib/three.min.js':
        source='/*'+(root/'lib/LICENSE-three.txt').read_text(encoding='utf-8')+'*/\n'+source
    if name=='js/hud.js':
        source='const images='+json.dumps(portraits)+';\n'+source.replace("'assets/portrait/' + key + '.png'","images[key]")
    return '<script>\n'+source.replace('</script',r'<\/script')+'\n</script>'
html=re.sub(r'<script src="([^"]+)"></script>',script,html)
html=html.replace('<link rel="stylesheet" href="css/style.css">','<style>\n'+(root/'css/style.css').read_text(encoding='utf-8')+'\n</style>')
assert '<script src=' not in html and 'assets/portrait/' not in html
dest=Path(sys.argv[1] if len(sys.argv)>1 else 'Night-Street-Last-Train-v072.html')
dest.write_text(html,encoding='utf-8')
print(dest,dest.stat().st_size)
