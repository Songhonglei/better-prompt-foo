"""Local browser checks. Fixture responses only affect this isolated browser context."""
from pathlib import Path
from urllib.parse import urlparse
import json
from playwright.sync_api import expect, sync_playwright

base = 'http://127.0.0.1:15500/'
with sync_playwright() as driver:
    browser = driver.chromium.launch()
    page = browser.new_page(viewport={'width': 1360, 'height': 850})
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', lambda r: r.continue_() if urlparse(r.request.url).hostname in (None, '127.0.0.1') else r.abort())
    page.goto(base)
    expect(page.locator('h1')).to_have_text('评估工作台')
    expect(page).to_have_url(base + 'evals')
    toggle = page.locator('.bp-menu-trigger')
    for width in [1360, 390, 320]:
        page.set_viewport_size({'width': width, 'height': 810})
        expect(page.locator('.bp-nav')).to_have_attribute('data-compact',str(width < 400).lower())
        toggle.focus()
        page.keyboard.press('Enter')
        expect(toggle).to_have_attribute('aria-expanded', 'true')
        page.keyboard.press('Tab')
        expect(page.locator('.bp-menu a').first).to_be_focused()
        page.keyboard.press('Escape')
        expect(toggle).to_be_focused()
        expect(toggle).to_have_attribute('aria-expanded', 'false')
    toggle.click()
    page.locator('.bp-menu').get_by_text('模型审计',exact=True).click()
    expect(page.locator('h1')).to_have_text('模型审计设置')
    expect(toggle).to_have_attribute('aria-expanded','false')
    if page.locator('.bp-install').count():
        page.locator('.bp-install summary').click()
        expect(page.locator('.bp-install ul')).to_be_visible()
    page.goto(base+'setup')
    page.get_by_role('button',name='提示词',exact=False).first.click()
    expect(page.locator('.bp-stage h2')).to_have_text('编写提示词')
    page.get_by_role('tab',name='YAML 编辑器').click()
    expect(page.get_by_role('tab',name='YAML 编辑器')).to_have_attribute('aria-selected','true')
    results = Path('.local/compare.json')
    if results.is_file():
        page.goto(base+'eval/'+json.loads(results.read_text())['evalId'])
        inputs = page.locator('td[data-field="Variable 1"]')
        expect(inputs.first).to_be_visible()
        container = page.locator('#results-table-container')
        assert container.evaluate('e=>e.scrollWidth<=e.clientWidth+2')
        page.get_by_role('button',name='聚焦输出').click()
        expect(inputs).to_have_count(0)
        page.get_by_role('button',name='恢复变量').click()
        expect(inputs.first).to_be_visible()
        page.set_viewport_size({'width': 1360, 'height': 850})
        expect(page.locator('td[data-field="Prompt 2"]').first).to_be_in_viewport()
        assert container.evaluate('e=>e.scrollWidth<=e.clientWidth+2')
    fixtures = [
        dict(evalId='demo-'+str(i),description='同名评估' if i<2 else 'LongInput'*70,createdAt=1715000000000+i,
             numTests=n,isRedteam=False,passRate=rate,providers=[],datasetId='test',label='local')
        for i,(n,rate) in enumerate([(3,100),(10,70),(0,0)])]
    state={'status':200,'rows':fixtures}
    page.route('**/api/results',lambda r:r.fulfill(status=state['status'],json={'data':state['rows']}))
    page.goto(base)
    table = page.locator('.bp-runs tbody tr[data-rowindex]')
    expect(table).to_have_count(3)
    expect(page.locator('.bp-focus a')).to_have_attribute('href','/eval/demo-1')
    page.locator('.bp-scopes').get_by_text('需复查').click()
    expect(table).to_have_count(1)
    expect(table.first).to_contain_text('demo-1')
    page.locator('.bp-scopes').get_by_text('全部',exact=False).first.click()
    page.get_by_role('searchbox').fill('demo-0')
    expect(table).to_have_count(1)
    expect(table.first).to_contain_text('demo-0')
    page.get_by_role('searchbox').fill('')
    page.set_viewport_size({'width': 375, 'height': 810})
    expect(table).to_have_count(3)
    expect(page.locator('.bp-nav')).to_have_attribute('data-compact','true')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert table.first.bounding_box()['height']<260
    state['status']=500
    page.locator('.bp-refresh').click()
    expect(page.get_by_text('数据加载失败')).to_be_visible()
    state.update(status=200,rows=[])
    page.locator('.bp-refresh').click()
    expect(page.get_by_text('暂无数据')).to_be_visible()
    expect(page.locator('.bp-focus')).to_have_count(0)
    assert not errors, errors
    print('PASS navigation, keyboard, setup, compact outputs, scopes, search, empty and retry')
    browser.close()
