"""Run via python3 tests/smoke.py with Chromium and Playwright installed."""
from playwright.sync_api import sync_playwright
import os, pathlib, time
root=pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=(['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface'] if os.getenv('TEST_GPU') else [])+['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':600,'height':368})
    issues=[]
    def report(e):
        print('ERROR',e,flush=True)
        issues.append(str(e))
    page.on('pageerror',report)
    page.on('console', lambda m: report(m.text[:1024]) if m.type=='error' else None)
    # Keep simulation frames controllable even on CI machines with a software GPU.
    page.add_init_script("""window.queue=[];window.requestAnimationFrame=fn=>queue.push(fn);
        window.advance=t=>{let q=queue;window.queue=[];q.forEach(fn=>fn(t))};""")
    page.goto((root/'index.html').as_uri()+('' if os.getenv('TEST_GPU') else '?gl'))
    page.wait_for_function('window.ready',polling=250,timeout=60000)
    def js(s):return page.evaluate(s)
    def click(s):
        js('document.querySelector('+repr('#'+s)+').click()')
    def hud():return js("document.querySelector('#year').textContent")
    def frame(t):
        js(f'window.advance({t})')
        print('frame',t,hud(),flush=True)
    def val(id,v):
        js("(()=>{let n=document.querySelector('#"+id+"'); n.value="+repr(str(v))+"; n.dispatchEvent(new Event('input'))})()")
    assert hud()=='Day 0'
    print('Loaded',flush=True)
    frame(1000)
    click('duration');click('duration1')
    click('destination');val('custom',200);click('apply')
    click('travel');frame(3500)
    assert hud()=='Year 100'
    click('play');frame(4500);assert hud()=='Year 100'
    click('reverse');frame(7000);assert hud()=='Day 0'
    click('go7');assert hud()=='Year 250'
    click('destination');val('custom',260);click('apply');click('travel')
    frame(9500);assert hud()=='Year 255'
    click('destination');val('custom',5);click('apply');frame(12000)
    assert hud()=='Year 130'
    click('stop');frame(13500);assert hud()=='Year 130'
    click('settings');click('tab5');click('save0')
    page.wait_for_function("document.querySelector('#toast').textContent.includes('Saved')",polling=100,timeout=12000)
    click('go0');click('read0')
    page.wait_for_function("document.querySelector('#year').textContent==='Year 130'",polling=100,timeout=12000)
    print('Saved and restored',flush=True)
    click('compare');click('split');frame(14000)
    assert js("document.querySelector('#compareHud').hidden") is False
    click('endCompare');click('go0')
    click('place');click('way2');frame(20000)
    assert js("document.querySelector('#place span').textContent")=='Juniper living room'
    click('place');click('tab2');click('mark');assert 'Day 0' in js("document.querySelector('#body').textContent")
    click('close')
    click('camera');click('m1');frame(20600)
    click('settings');click('tab1');frame(21000)
    print(js("document.querySelector('#statistics').textContent"),flush=True)
    click('tab3');val('field6',4);click('applyWorld')
    page.wait_for_function("document.querySelector('#toast').textContent.includes('Desert')",polling=200,timeout=20000)
    frame(22000)
    click('settings');click('tab5');click('read3')
    page.wait_for_function("document.querySelector('#panel').hidden",polling=200)
    frame(24000)
    assert not issues,issues
    b.close()
    print('Smoke test passed')
