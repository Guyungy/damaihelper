"""Visible Chrome, one Damai detail page, manual login and checkout."""
import re
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

CST = timezone(timedelta(hours=8))
HOSTS = {"detail.damai.cn", "m.damai.cn", "m-detail.damai.cn", "item.damai.cn", "www.damai.cn"}
DATE = ".bui-dm-sku-calendar .bui-calendar-day-box"
SESSION = ".sku-times-card .bui-dm-sku-card-item"
TIER = ".sku-tickets-card .bui-dm-sku-card-item"
COUNTER = ".bui-dm-sku-counter"


class Handoff(Exception):
    """Stop making choices and let the user inspect Chrome."""


def event_host(url):
    p = urlsplit(url)
    if p.scheme != "https" or p.netloc not in HOSTS or p.path in ("", "/") or "\\" in url:
        raise ValueError("请填写大麦演出详情页的 HTTPS 链接")
    return p.netloc


def validate(params):
    event_host(params["event_url"])
    if params["platform"] != "damai" or not 1 <= params["tickets"] <= 20:
        raise ValueError("实机选票支持大麦，请检查平台与张数")
    for key in ("session_priorities", "date_priorities", "ticket_prices"):
        items = params[key]
        if not isinstance(items, list) or any(type(i) is not int or i < 1 for i in items):
            raise ValueError("优先级和票价必须是正整数列表")
    if not params["session_priorities"] or not params["date_priorities"]:
        raise ValueError("请指定日期和场次顺序")
    if type(params["budget"]) is not int or params["budget"] < 0:
        raise ValueError("总预算格式不正确")
    sale = params["strike_time"] if params["auto_strike"] else ""
    if sale:
        dt = datetime.fromisoformat(sale)
        value = (dt if dt.tzinfo else dt.replace(tzinfo=CST)).timestamp()
        if value < time.time() - 60:
            raise ValueError("开售时间已过，若要立即选票请清空定时")
        return value
    return 0


def available(el):
    return (el.is_displayed() and el.is_enabled() and el.get_attribute("aria-disabled") != "true"
            and not re.search(r"disabled|sold-out|notticket|无票|缺货|售罄|不可选|未开售|登记",
                              (el.get_attribute("class") or "") + " " + el.text)
            and not el.find_elements("css selector", ".notticket,.disabled,[aria-disabled=true]"))


def price_of(label):
    amounts = re.findall(r"(?:[¥￥]\s*(\d+)(?:\.00?)?|(?<![\d.])(\d+)(?:\.00?)?\s*元)", label)
    if re.search(r"\d,\d|\d+\.(?!0{1,2}(?!\d))\d|起售|元起|折后|原价", label):
        return None
    values = {int(a or b) for a, b in amounts}
    return next(iter(values)) if len(values) == 1 else None


def choose_tier(elements, params):
    prices = params["ticket_prices"]
    options = []
    for el in elements:
        if not available(el):
            continue
        amount = price_of(el.text)
        if not amount or (prices and amount not in prices):
            continue
        if params["budget"] and amount * params["tickets"] > params["budget"]:
            continue
        rank = prices.index(amount) if prices else amount * (-1 if params["price_range"] == "highest_to_lowest" else 1)
        options.append((rank, amount, el))
    if not options:
        raise Handoff("没有匹配的可选票档，请手动核对价格与库存")
    options.sort(key=lambda x: x[0])
    if len(options) > 1 and options[0][1] == options[1][1]:
        raise Handoff("同价票档不唯一，请手动选区")
    return options[0][1:]


def select(driver, params, stop, report):
    host = event_host(params["event_url"])

    def check():
        if stop.is_set():
            raise InterruptedError()
        p = urlsplit(driver.current_url)
        if p.scheme != "https" or p.netloc != host:
            raise Handoff("页面已跳转，请在浏览器中继续")
        if any(e.is_displayed() for e in driver.find_elements("css selector",
                ".realname-popup,iframe[src*='captcha'],[role='alertdialog'],.login-dialog")):
            raise Handoff("请在浏览器中处理验证或实名提示")

    def visible(selector):
        check()
        return [e for e in driver.find_elements("css selector", selector) if e.is_displayed()]

    def click(el):
        check()
        if not available(el):
            raise Handoff("选项状态已变更，请手动确认")
        el.click()
        if stop.wait(.35):
            raise InterruptedError()

    def ordered(selector, order, name):
        items = visible(selector)
        for i in order:
            if i <= len(items) and available(items[i-1]):
                click(items[i-1])
                report(50, f"已点击第 {i} 个{name}")
                return
        raise Handoff(f"没有可用的指定{name}，请在页面核对")

    # Never click payment, confirmation or registration controls.
    if not visible(SESSION) and not visible(TIER) and not visible(DATE):
        controls = visible(".buy__button")
        if len(controls) != 1 or controls[0].text.strip() not in {"立即购买", "立即预订", "选择票档", "选座购买"}:
            raise Handoff("未识别到选票入口，请检查开售状态、登录或页面版本")
        click(controls[0])
        for _ in range(12):
            if visible(SESSION) or visible(TIER) or visible(DATE):
                break
            if stop.wait(.25):
                raise InterruptedError()

    if visible(DATE):
        ordered(DATE, params["date_priorities"], "日期")
    elif params["date_priorities"] != [1]:
        raise Handoff("未找到指定日期控件")
    if visible(SESSION):
        ordered(SESSION, params["session_priorities"], "场次")
    elif params["session_priorities"] != [1]:
        raise Handoff("未找到指定场次控件")
    amount, option = choose_tier(visible(TIER), params)
    click(option)
    report(75, f"已点击 ¥{amount} 票档，目标 {params['tickets']} 张")
    for _ in range(params["tickets"] + 1):
        counters = visible(COUNTER)
        if len(counters) != 1:
            raise Handoff("未识别张数控件，请手动核对张数")
        counter = counters[0]
        fields = counter.find_elements("css selector", "input")
        current = fields[0].get_attribute("value") if len(fields) == 1 else counter.text.strip(" +-−\n")
        if not current or not current.isdecimal():
            raise Handoff("无法确认当前张数，请手动核对")
        n = int(current)
        if n == params["tickets"]:
            return f"已读到 {n} 张，票面合计 ¥{amount*n}。请核对场次和金额后自行提交，未下单"
        plus = visible(COUNTER+" .plus-enable")
        if n > params["tickets"] or len(plus) != 1 or n < 1:
            break
        click(plus[0])
    raise Handoff("未达到目标张数，请核对限购和剩余票量")


def run_live(params, stop, report):
    sale = validate(params)
    try:
        from selenium import webdriver
    except ImportError:
        raise RuntimeError("请先安装 Selenium 4 和 Chrome") from None
    options = webdriver.ChromeOptions()
    options.add_experimental_option("detach", True)
    report(5, "启动可见 Chrome，请在官网自行登录")
    try:
        driver = webdriver.Chrome(options=options)
    except Exception:
        raise RuntimeError("无法启动 Chrome，请检查 Selenium、Chrome 和驱动版本") from None
    try:
        if stop.is_set():
            raise InterruptedError()
        driver.set_page_load_timeout(30)
        driver.get(params["event_url"])
        remaining = sale - time.time()
        if remaining > 0:
            report(20, "等待设定的开售时刻，请先登录并返回目标页，保持电脑唤醒")
            if stop.wait(remaining):
                raise InterruptedError()
            if event_host(driver.current_url) != event_host(params["event_url"]):
                raise Handoff("页面已跳转，请手动继续")
            driver.get(params["event_url"])
        report(35, "读取当前页面的可选场次和票档")
        return select(driver, params, stop, report)
    except (Handoff, InterruptedError):
        raise
    except Exception:
        raise Handoff("页面已变化或浏览器不可用，请手动核对，未提交订单") from None
    finally:
        # Keep the visible window with the user, without an active WebDriver session.
        driver.service.stop()
