"""Optional Selenium adapter integration test. Data URL only, no ticket server."""
import threading
from unittest.mock import patch
from urllib.parse import quote
from selenium import webdriver
from scripts.live_ticket import select
from scripts.config_manager import resolve_ticket_params

markup = """<!doctype html><meta charset=utf-8>
<div class=sku-times-card>
<button class=bui-dm-sku-card-item disabled>场次一 无票</button>
<button class=bui-dm-sku-card-item onclick="window.second=true">场次二</button>
</div>
<div class=sku-tickets-card>
<button class=bui-dm-sku-card-item onclick="window.wrong=true">¥880</button>
<button class=bui-dm-sku-card-item disabled>680元 售罄</button>
<button class=bui-dm-sku-card-item onclick="window.fallback=true">480元</button>
</div>
<div class=bui-dm-sku-counter><input value=1><button class=plus-enable
 onclick="this.previousElementSibling.value++">+</button></div>
<button class=sku-footer-buy-button onclick="window.wrong=true">提交订单</button>"""
options = webdriver.ChromeOptions()
options.add_argument("--headless=new")
params = resolve_ticket_params({"accounts":{"test":{"target":{
    "event_url":"https://detail.damai.cn/item.htm?id=123",
    "tickets":2,"budget":1500,"priorities":{"prices":[880,680,480],"session":[1,2]}}}}})
with webdriver.Chrome(options=options) as browser:
    browser.get("data:text/html;charset=utf-8,"+quote(markup))
    # Only the URL inspection is stubbed. Chrome renders and handles every click.
    with patch.object(webdriver.Chrome, "current_url", params["event_url"]):
        result = select(browser, params, threading.Event(), print)
    assert browser.execute_script("return !!(window.second && window.fallback && !window.wrong)")
    assert "¥960" in result and "2 张" in result
    print(result)
