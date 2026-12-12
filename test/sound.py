"""Render music layers and cues offline. Audio device and game loop are unnecessary."""
from pathlib import Path
import os,shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('BROWSER') or shutil.which('chromium'),args=['--no-sandbox'])
 page=b.new_page()
 page.add_script_tag(path=str(root/'js/audio.js'))
 samples=page.evaluate("""async()=>{
  const z=ZankoAudio, rate=44100;
  async function render(mode,cues=false){
   const c=new OfflineAudioContext(2,rate*4,rate),g=z.build(c);
   g.bgm.gain.value=z.LEVEL.bgm*.92;
   z.scoreMode(g,mode,0);z.music(g,0,4);
   if(cues)for(const [name,t] of [['coil',.3],['lock',.85],['lift',1.22],['tune',1.75],['parry',2.45],['fracture',2.63],['collapse',3.15]]){
    z.duck(g,name,t);z.sfx(g,{t:name},t+.004);
   }
   const a=await c.startRendering();
   return a.getChannelData(0);
  }
  const rows=[];let prev;
  for(let mode=0;mode<=6;mode++){
    const s=await render(mode===6?4:mode,mode===6);
    let sq=0,peak=0,delta=0;
    for(let i=0;i<s.length;i++){
     sq+=s[i]*s[i];peak=Math.max(peak,Math.abs(s[i]));
     if(prev)delta+=Math.abs(s[i]-prev[i]);
    }
    rows.push([mode,Math.sqrt(sq/s.length),peak,delta/s.length]);prev=s;
  }
  return rows
 }""")
 for i,rms,peak,change in samples:
  assert 0<rms<peak<1 and (not i or change>1e-5),(i,rms,peak,change)
  print('PASS',i,'rms',round(rms,6),'peak',round(peak,5),'difference',round(change,6))
 b.close()
