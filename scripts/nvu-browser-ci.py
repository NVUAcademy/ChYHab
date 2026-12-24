"""Isolated browser gate, synthetic practice only. No remote app, real mic, user account or model."""
import os, time, subprocess, tempfile, pathlib, socket, urllib.request, json
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
with socket.socket() as s:
    s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
base=f'http://127.0.0.1:{port}'
with tempfile.TemporaryDirectory(prefix='nvu-browser-ci-') as td:
    env=dict(os.environ,CHYHAB_PORT=str(port),CHYHAB_DB=str(pathlib.Path(td)/'qa.sqlite'))
    server=subprocess.Popen(['node','local.cjs'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(80):
            try:
                with urllib.request.urlopen(base,timeout=1) as r:
                    if r.status==200:break
            except Exception:time.sleep(.1)
        else:raise AssertionError('loopback server unavailable')
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True)
            for device,w,h in [('iphone-sized',393,852),('android-sized',412,915)]:
                c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2,accept_downloads=True,service_workers='allow')
                c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base+'/') else route.abort())
                page=c.new_page(); errors=[]
                page.on('pageerror',lambda err:errors.append(str(err)))
                page.goto(base+'/',wait_until='domcontentloaded')
                page.locator('#nvu-beta-hub').wait_for(state='visible')
                # Ensure actual UI interactions, not a module-presence check.
                click=lambda selector:page.locator(selector).click(timeout=7000)
                click('[data-task="diagnostic"]')
                q=page.locator('#nvu-q').inner_text()
                assert q and '___' in q, f'{device}: no item'
                answer={'I borrow books from the ___.':'library','She ___ to school every morning. (go)':'goes','Complete: Could I have a glass of ___?':'water','Excuse me, ___ is the nearest station?':'where','Yesterday we ___ football. (play)':'played','A ticket to a place and back is a ___ ticket.':'return','She ___ already finished her homework. (have)':'has','Could you please ___ that? I did not hear it.':'repeat','Complete: To make my English better, I want to ___ it.':'improve'}.get(q)
                if answer is None: raise AssertionError('unexpected diagnostic item '+q)
                page.locator('#nvu-answer').fill(answer); click('#nvu-submit')
                assert 'Đúng!' in page.locator('#nvu-result').inner_text(), (device,page.locator('#nvu-result').inner_text())
                click('[data-tab="progress"]')
                assert page.locator('#nvu-dna li').count()==3
                assert page.locator('#nvu-pulse').inner_text()
                # Data consent default false; no evidence passport event written without opt-in.
                assert page.evaluate("window.NVUEvidence && localStorage.getItem(NVUEvidence.storageKey)===null")
                click('[data-tab="learn"]');page.locator('#nvu-evidence-consent').check();click('[data-task="next"]')
                page.locator('#nvu-answer').fill('synthetic');click('#nvu-submit')
                assert page.evaluate("JSON.parse(localStorage.getItem(NVUEvidence.storageKey)).events.length>0")
                click('[data-tab="coach"]');click('#nvu-hint')
                page.locator('#nvu-coach-answer').fill('go');click('#nvu-coach-submit');assert 'went' in page.locator('#nvu-coach-result').inner_text()
                click('#nvu-coach-retry');page.locator('#nvu-coach-answer').fill('went');click('#nvu-coach-submit');assert 'Đúng' in page.locator('#nvu-coach-result').inner_text()
                page.locator('#nvu-speech-text').fill('Synthetic manual transcription');click('#nvu-manual')
                assert 'không chấm phát âm' in page.locator('#nvu-speech-status').inner_text()
                click('[data-tab="play"]');click('#nvu-quest');assert '9/12' in page.locator('#nvu-quest-result').inner_text()
                assert page.locator('#nvu-adaptive-games').is_visible()
                # Check existing game routes are present; avoid creating live/wallet sessions.
                page.evaluate("showScreen('screen-games')")
                for gid in ['bloomville','chybuddy','meteor_blast','word_flip']:
                    assert page.locator(f'.bv-card[data-game="{gid}"]').count()==1, gid
                page.evaluate("showScreen('screen-home')");click('[data-tab="progress"]')
                with page.expect_download() as dl:click('#nvu-export')
                file=dl.value.path();data=json.loads(pathlib.Path(file).read_text(encoding='utf-8'))
                assert data['scope']=='local-beta-not-research'
                assert not any('synthetic manual' in json.dumps(data).lower() for _ in [0])
                page.once('dialog',lambda dialog:dialog.accept());click('#nvu-delete')
                assert page.evaluate("localStorage.getItem('chyhab_beta_journey_v1')===null && localStorage.getItem(NVUEvidence.storageKey)===null")
                page.wait_for_function("!!navigator.serviceWorker.controller",timeout=15000)
                c.set_offline(True)
                page.reload(wait_until='domcontentloaded')
                page.locator('#nvu-beta-hub').wait_for(state='visible')
                click('[data-task="diagnostic"]')
                assert '___' in page.locator('#nvu-q').inner_text()
                assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth+2"),f'{device}: horizontal overflow'
                assert not errors,(device,errors[:5])
                c.close()
                print(f'{device}: diagnostic, scoring, consent, coach, quest, game route cards, export/delete, SW offline PASS',flush=True)
            b.close()
    finally:
        server.terminate()
        try:server.wait(5)
        except subprocess.TimeoutExpired:server.kill();server.wait()
