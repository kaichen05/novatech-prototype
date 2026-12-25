# Real-browser click test. Needs: pip install playwright && playwright install chromium
import pathlib
from playwright.sync_api import sync_playwright
url=(pathlib.Path(__file__).resolve().parent.parent/'index.html').as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_page(viewport={'width':1366,'height':850}); errors=[]
    p.on('pageerror',lambda e:errors.append(str(e))); p.on('dialog',lambda d:d.accept())
    def go(h): p.evaluate(f"location.hash='#/{h}'"); p.wait_for_timeout(80)
    def sign(a,pw='demo1234'):
        p.fill('[name=email]',a.lower()+'@novatech.demo'); p.fill('[name=password]',pw); p.get_by_role('button',name='Sign in',exact=True).click(); p.wait_for_timeout(120)
    def who(a): p.get_by_role('button',name='Sign out').click(); sign(a)
    def fill(**kw):
        for k,v in kw.items():
            el=p.locator(f'[name="{k}"]')
            el.select_option(v) if el.evaluate('e=>e.tagName')=='SELECT' else el.fill(v)
    def click(n): p.get_by_role('button',name=n,exact=True).click(); p.wait_for_timeout(120)
    def db(js): return p.evaluate('()=>{load();return '+js+'}')
    p.goto(url); sign('C001','wrong'); assert p.locator('.signin').count()==1; p.screenshot(path='/tmp/login.png'); sign('C001')
    go('reqform'); fill(name='E2E App',desc='d',budget='10000',due='2027-08-01',features='f'); click('Save request')
    rid=db('db.requests.at(-1).id')
    who('PM'); go('request/'+rid); fill(cost='9000',weeks='8',items='App'); click('Send proposal')
    who('C001'); go('request/'+rid); click('Approve proposal'); click('Confirm simulated payment')
    pid=db('db.projects.at(-1).id'); assert db('db.projects.length')==3
    who('PM'); go('task/'+pid); fill(name='Build',desc='d',emp='E002',due='2027-02-01',progress='60'); click('Save task')
    assert db(f"progress('{pid}')")==60
    tid=db('db.tasks.at(-1).id'); go(f'task/{pid}/{tid}'); fill(status='Completed'); click('Save task')
    assert db(f"progress('{pid}')")==100
    who('C001'); go('project/'+pid); fill(desc='More',reason='Need'); click('Submit change request')
    who('PM'); go('project/'+pid); click('Approve'); fill(status='Completed'); click('Save project')
    who('C001'); go('project/'+pid); fill(comment='Great'); click('Submit feedback')
    p.reload(); p.wait_for_timeout(200); assert db('db.feedback.length')==1
    who('PM'); go('task/PRJ-002'); fill(name='Temp',desc='d',emp='E001',due='2027-02-01'); click('Save task')
    n=db('db.tasks.length'); p.get_by_role('button',name='Delete').last.click(); p.wait_for_timeout(120); assert db('db.tasks.length')==n-1
    go('dashboard'); p.wait_for_timeout(4200); p.screenshot(path='/tmp/desk.png')
    p.set_viewport_size({'width':768,'height':900}); go('reports'); p.screenshot(path='/tmp/tab.png')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'tablet overflow'
    assert p.evaluate("[...document.querySelectorAll('.stats .card')].every(c=>c.scrollWidth<=c.clientWidth)"), 'clipped figures'
    assert not errors, errors
    print('E2E PASS: full click workflow, reload, delete dialog, tablet width, no page errors'); b.close()
