from playwright.sync_api import sync_playwright
import re
import os as _os
p_=_os.path.join(_os.path.dirname(_os.path.abspath(__file__)),'out','index.html')
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1280,'height':900})
    pg.goto('http://127.0.0.1:8765/index.html'); pg.wait_for_timeout(1500)
    inner=pg.evaluate("""()=>{const a=document.getElementById('app').cloneNode(true);
      a.querySelectorAll('canvas').forEach(c=>{c.removeAttribute('width');c.removeAttribute('height')});
      a.querySelectorAll('video').forEach(v=>v.removeAttribute('src'));   // the live script sets sources; avoid double downloads
      return a.innerHTML}""")
    b.close()
s=open(p_).read()
s=s.replace('<!--PRERENDER-->', inner)
open(p_,'w').write(s); print(len(inner))
