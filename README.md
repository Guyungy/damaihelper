<div align="center">
  <a href="https://guyungy.github.io/damaihelper/"><img src="docs/assets/readme/cover.svg" width="100%" alt="DamaiHelper AI 抢票助手。识别偏好，定时执行，首选售罄后按顺序换档。"></a>
  <br><br>
  <a href="https://guyungy.github.io/damaihelper/"><img src="docs/assets/readme/try.svg" width="27%" alt="在线体验抢票台"></a>
  &nbsp;
  <a href="https://github.com/Guyungy/damaihelper/releases/tag/ai-ticket-v1"><img src="docs/assets/readme/download.svg" width="27%" alt="下载本地版"></a>
  &nbsp;
  <a href="https://github.com/Guyungy/damaihelper"><img src="docs/assets/readme/star.svg" width="34%" alt="去仓库点 Star"></a>
</div>

<p align="center"><strong>大麦抢票助手 · Python + Selenium · 可选 Ollama 本地大模型</strong><br>
<a href="#本机开抢">快速启动</a>　·　<a href="https://guyungy.github.io/damaihelper/planner.html">海报识票</a>　·　<a href="docs/evaluation.md">实测记录</a>　·　<a href="CHANGELOG.md">更新日志</a></p>

## 「两个人，预算 1,500 元，想离舞台近一点。」

DamaiHelper 把这句话变成一条抢票任务。先按两张票算，880 元超出预算，首选 **680 元**。开售时，如果页面显示这档售罄，本地助手就按 **480 → 380** 的顺序往下找。

[![抢票台实机截图，左侧调整偏好、票档与场次，右侧推演售罄和备选顺序](docs/assets/readme/console.png)](https://guyungy.github.io/damaihelper/)

**[点开抢票台，试着让 680 元售罄](https://guyungy.github.io/damaihelper/)**。点击图下方的 ¥680，看首选切换到 ¥480，两张合计 ¥960。再把偏好改成「越便宜越好」，看看顺序怎么变。

网页用示意场馆推演，不读取实时库存。**实机选票需要在你的电脑上运行**。当前适配部分大麦页面，登录、验证、确认订单和付款都由你完成。

## 本机开抢

1. [下载 DamaiHelper-AI-Ticket.zip](https://github.com/Guyungy/damaihelper/releases/download/ai-ticket-v1/DamaiHelper-AI-Ticket.zip)，解压。准备 Chrome 和 Python 3.10+。
2. 在解压目录打开终端，运行下方命令。Windows 可将 `python3` 换成 `py -3`。

```sh
python3 -m pip install "selenium>=4.20,<5"
python3 tools/assistant.py
```

3. 打开 [本机抢票台](http://127.0.0.1:8788/)，填入真实票价、张数和场次顺序，点 **生成抢票任务**。粘贴大麦详情链接，核对日期序号和开售时间。时间按北京时间填写，留空会立即尝试。
4. 点 **在 Chrome 启动选票**。定时任务会先打开浏览器，留出登录时间。开票前请返回演出详情页，保持电脑唤醒。到点重新打开目标页，按页面顺序尝试日期、场次、票档和张数。窗口保留给你检查订单。

> **首次使用建议先演练。** 页面可能改版，序号可能变化。程序遇到验证、同价多区、无法确认张数或没有可用票档时会停下来。任务完成只表示选票步骤结束，订单状态以官方页面为准。

<details>
<summary><b>已经下载了 task.json？从命令行启动</b></summary>

把文件放进解压目录，先检查配置。请勿把包含私人链接的任务文件发到公开仓库。

```sh
python3 scripts/main.py --config task.json --dry-run
```

核对无误后执行实机选票。

```sh
python3 scripts/main.py --config task.json --real
```

| 参数 | 示例 | 实际作用 |
| --- | --- | --- |
| 日期顺序 | `1 2` | 从 1 开始，按页面可见日期的排列顺序选第一个可用项 |
| 场次顺序 | `2 1` | 第二场不可选再尝试第一场 |
| 票档顺序 | `680 480 380` | 按票面金额匹配，跳过超预算和不可用的选项 |
| 总预算 | `1500` | 票价乘张数，不含服务费。请在下单前核对最终金额 |

日期、场次和票档依次选择。已选场次的所有指定票档都不可用时会交给你处理，不自动跨场重试。

</details>

## AI 做了什么

| 你关心的事 | 怎么处理 |
| --- | --- |
| 「只要进场就行」 | [浏览器分类器](site/strategy.mjs)用字符近邻识别低价、中档和高档偏好。张数、预算单独提取，结果可以手改。 |
| 「更想坐前排」 | 默认用高价档近似靠前偏好，实际视野以座位图为准。本地大模型可以从候选价位中再选一档，点击采用才生效。 |
| 「群里两张截图的开售时间不一样」 | [识读海报](https://guyungy.github.io/damaihelper/planner.html)在设备上跑中英文 OCR。核对改期、限购和票价后，点「带入抢票台」。 |
| 「抢的时候还要等模型吗？」 | 执行前已确定票价顺序。开售时由 [Python 选票逻辑](scripts/live_ticket.py)读取页面，执行路径不调用大模型。 |

<details>
<summary><b>接入 Ollama 或兼容接口</b></summary>

先启动 Ollama，再准备一个模型。普通选票无需安装大模型。

```sh
ollama pull qwen2.5:0.5b
python3 tools/assistant.py --model qwen2.5:0.5b
```

[本机抢票台](http://127.0.0.1:8788/)可让模型推荐首选票价，[海报页](http://127.0.0.1:8788/planner.html)可标注公告原句。服务端校验候选值和引文来源。小模型仍可能选错或漏读，请自行核对。

也支持 `--endpoint` 指向提供 JSON 模式的 OpenAI 兼容接口，地址需包含 `/v1`。密钥只通过服务端环境变量 `DAMAI_AI_KEY` 传入。使用远程模型时，点击推荐会发送偏好与候选价格，点击公告标注会发送公告全文。请移除私人信息。

</details>

## 实测到哪一步了？

在[本地 Chrome 测试页](tests/browser_fixture.py)上，第一场无票，第二场可选。880 元超预算，680 元售罄。程序选中了第二场、480 元、2 张，读取到总票面金额 **960 元**，提交按钮没有被点击。

这是本地控件测试。真实场次、库存和订单结果尚未验证。没有抢票成功率数据。[查看复现方法与模型局限](docs/evaluation.md)

<details>
<summary><b>从源码构建 · 旧版控制台 · API</b></summary>

准备 Node.js 22、Python 3.10+ 和 Chrome。在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts
npm test
npm run build
python3 -m unittest discover -s tests
python3 -m pip install "selenium>=4.20,<5"
python3 tools/assistant.py
```

静态站只发布 `_site/`。不要公开整个仓库或把本地控制台暴露到公网。

- 运行 `python3 web_server.py` 可使用原有控制台。先在 `web-ui/` 下执行 `npm ci && npm run build` 可切换到 React 界面。默认地址为 [localhost:8765](http://localhost:8765/)。
- `POST /api/ticket/start` 默认演练。传入布尔值 `dry_run: false` 会启动本机 Chrome。通过 `GET /api/ticket/status` 查看状态，`POST /api/ticket/stop` 停止任务。
- [任务编排](scripts/task_runner.py) · [模型服务](tools/assistant.py) · [React 面板](web-ui/) · [历史脚本](ticket_script.py)。新版实机选票不依赖旧脚本、代理或 YOLO，也无需提供账号密码。
- [开票日历](https://guyungy.github.io/damaihelper/planner.html#saved)和[模拟选区](https://guyungy.github.io/damaihelper/planner.html#lab)保留在辅助工具中。

</details>

## 下次开抢前，从 Stars 找回来

如果用得上，在仓库右上角点 **☆ Star** 收藏。欢迎[反馈页面兼容性](https://github.com/Guyungy/damaihelper/issues/new)，请附浏览器版本、脱敏后的控件文字和任务阶段，别上传账号、Cookie、证件、订单或二维码。

[AGPL-3.0](LICENSE) · [第三方组件](site/credits.txt) · 独立开源项目，与大麦无隶属关系。请遵守票务平台规则。
