"""Run after npm run build. Ship only the browser UI and task runtime."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
files = ["LICENSE", "tools/assistant.py", "scripts/__init__.py", "scripts/config_manager.py",
         "scripts/live_ticket.py", "scripts/log_store.py", "scripts/main.py",
         "scripts/task_runner.py", "scripts/scheduler.py", "scripts/multi_account_manager.py",
         "scripts/selenium_driver.py", "scripts/mock_dependency_manager.py"]
if not (root / "_site/index.html").exists():
    raise SystemExit("Run npm run build first")
files += [p.relative_to(root).as_posix() for p in sorted((root / "_site").rglob("*"))
          if p.is_file() and not p.is_symlink() and not p.name.startswith(".")]

with ZipFile(root / "DamaiHelper-AI-Ticket.zip", "w", ZIP_DEFLATED) as out:
    for f in files:
        out.write(root / f, f)
    out.writestr("README.txt", """DamaiHelper AI 抢票助手 · 实机选票预览版
https://github.com/Guyungy/damaihelper/tree/ai-ticket-v1

解压本文件。准备 Python 3.10+ 和 Chrome。打开终端，在解压后的目录中运行
python3 -m pip install "selenium>=4.20,<5"
python3 tools/assistant.py

用浏览器打开 http://127.0.0.1:8788/ 。Windows 可用 py -3 代替 python3。
点击生成任务，核对链接、开抢时刻、日期和场次顺序。确认后点击在 Chrome 启动选票。
保持电脑唤醒并提前登录。张数、价格和日期请在页面复核。需自行登录、验证、确认订单、支付。
默认使用本机偏好分类器。可选模型需另装 Ollama 并准备 qwen2.5:0.5b。

如果已有网站导出的 task.json，可将文件放入本目录后执行
python3 scripts/main.py --config task.json --dry-run
确认演练参数后，实机选票执行
python3 scripts/main.py --config task.json --real

仅尝试匹配大麦详情页的特定选票控件。页面可能变更，未验证真实订单，不保证抢到票。
不需要提交账号、密码或 Cookie。应用只服务本机。请遵守平台规则。
AGPL-3.0 · 第三方组件说明见 _site/site/credits.txt。
""")
