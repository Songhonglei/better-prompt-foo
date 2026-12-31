"""Read-only viewer checks with a fresh local browser profile. No external requests."""
import json
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect

base = 'http://127.0.0.1:15500/'
routes = {
    'model-audit/setup': '模型审计设置', 'model-audits': '扫描历史',
    'setup': '创建评估', 'history': '评估历史', 'evals': '评估列表',
    'datasets': '数据集', 'prompts': '提示词', 'media': '媒体库',
    'redteam/setup': '目标设置', 'login': '欢迎使用 Promptfoo',
}
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 1440, 'height': 960})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', lambda r: r.continue_() if urlparse(r.request.url).hostname in (None,'127.0.0.1') else r.abort())
    page.set_default_timeout(6000)
    body = page.locator('body')
    html = page.locator('html')
    for route, title in routes.items():
        page.goto(base + route)
        expect(body).to_contain_text(title)
        expect(html).to_have_attribute('lang','zh-CN')
    page.goto(base + 'model-audit/setup')
    expect(body).to_contain_text('模型审计设置')
    page.get_by_role('button', name='切换到英文', exact=False).click()
    expect(html).to_have_attribute('lang','en')
    expect(body).to_contain_text('Model Audit Setup')
    assert page.url == base + 'model-audit/setup'
    page.reload()
    expect(body).to_contain_text('Model Audit Setup')
    page.get_by_role('button', name='Switch to Chinese', exact=False).click()
    expect(html).to_have_attribute('lang','zh-CN')
    expect(body).to_contain_text('模型审计设置')
    for width in [320, 375, 390, 768, 1440]:
        page.set_viewport_size({'width':width,'height':830})
        page.wait_for_timeout(160)
        box = page.locator('header').first
        controls = [b.bounding_box() for b in box.locator('button,a').all() if b.is_visible()]
        visible = sorted([b for b in controls if b and b['width']>5],key=lambda b:b['x'])
        for i,r in enumerate(visible):
            assert r['x'] >= 0 and r['x']+r['width']<=width+1, (width,visible)
            if i: assert visible[i-1]['x']+visible[i-1]['width']<=r['x']+1,(width,visible)
    exported = Path('.local/compare.json')
    if exported.exists():
        run = json.loads(exported.read_text())
        page.goto(base + 'eval/' + run['evalId'])
        for item in ['{{input}}','invoice-search','"amountFen":2109','Missing required skill(s): invoice-check','66.67%']:
            expect(body).to_contain_text(item)
        fails = page.get_by_role('button',name='失败',exact=True)
        fails.click()
        expect(fails).to_have_attribute('aria-pressed','true')
        expect(body).to_contain_text('F01 财务')
        expect(body).not_to_contain_text('F02 财务')
        page.get_by_role('button',name='全部',exact=True).click()
        expect(body).to_contain_text('F02 财务')
        page.get_by_role('button',name='表格设置').first.click()
        expect(body).to_contain_text('固定表头')
    page.goto(base+'redteam/setup')
    dialog = page.get_by_role('dialog')
    dialog.get_by_role('button',name='开始配置').click()
    page.locator('#target-name').fill('Annual Report · Save')
    page.once('dialog',lambda dialog:dialog.dismiss())
    page.get_by_role('button',name='切换到英文').click()
    expect(page.locator('#target-name')).to_have_value('Annual Report · Save')
    assert not errors, errors
    print('PASS',len(routes),'routes, language switching, reload, 5 widths, filters, raw evidence, edit guard')
    browser.close()
