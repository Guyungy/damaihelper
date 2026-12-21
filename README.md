<div align="center">
  <a href="https://guyungy.github.io/damaihelper/"><img src="docs/assets/readme/cover.svg" width="100%" alt="DamaiHelper AI · 开源演出助手，把演出海报变成开票提醒"></a>
  <br><br>
  <a href="https://guyungy.github.io/damaihelper/"><img src="docs/assets/readme/try.svg" width="27%" alt="在线体验"></a>
  &nbsp;
  <a href="https://guyungy.github.io/damaihelper/#lab"><img src="docs/assets/readme/lab.svg" width="27%" alt="模拟选票"></a>
  &nbsp;
  <a href="https://github.com/Guyungy/damaihelper"><img src="docs/assets/readme/star.svg" width="34%" alt="去仓库点 Star"></a>
</div>

<p align="center"><b>浏览器打开即用 · 免登录 · 海报在本机识读</b><br>
<a href="https://github.com/Guyungy/damaihelper/releases/tag/ai-preview-20261222">下载免构建版</a>　·　<a href="docs/assets/walkthrough.gif">20 秒实操</a>　·　<a href="docs/evaluation.md">实测与局限</a></p>

## 两个人，1,500 元，正面看台刚刚售罄。你选哪区？

<p><a href="https://guyungy.github.io/damaihelper/#lab"><picture><source media="(max-width: 650px)" srcset="docs/assets/readme/lab-mobile.png"><img src="docs/assets/readme/lab.png" width="100%" alt="模拟选票实机画面。正面售罄，内场每张 880 元，左右侧 580 元，后区 380 元。点击进入模拟场馆。"></picture></a></p>

**[进场试一局](https://guyungy.github.io/damaihelper/#lab)**　先点「正面」，再点「开始模拟」。换到预算内的区域，看看用了几秒、还剩多少钱。

<details>
<summary><b>揭晓上图的三种选择</b></summary>

| 选区 | 两张票 | 怎么取舍 |
| --- | ---: | --- |
| 内场 | ¥1,760 | 离舞台近，超出预算 ¥260 |
| 左侧或右侧 | ¥1,160 | 剩 ¥340，先看侧屏有没有遮挡 |
| 后区 | ¥760 | 剩 ¥740，距离更远，适合看全景 |

</details>

DamaiHelper 使用虚构场馆和票价供你练习，不连接票务平台，不代购、不下单。

## 开票改了时间，你的闹钟改了吗？

首发海报写着 **12:00**，主办方后来改成了 **18:00**。把两份公告放在一起，DamaiHelper 会列出两个候选时间。对照原文选定 18:00，导出的日历文件里就有 **17:30 和 17:55** 两次提醒。导入后记得检查日历的通知权限。

| 你手上有什么 | 可以直接做什么 |
| --- | --- |
| 一张开票截图 | 用浏览器里的中英文 OCR 读出文字，对照原图修正日期、价格和限购数。 |
| 一群还没商量好的朋友 | 填人数和总预算。示例里两张 ¥680 共 ¥1,360，还剩 ¥140。换个票档，分享文案跟着变。 |
| 同一天开票的几场演出 | 计划只保存在当前浏览器，不存原图和公告全文。开票相隔不足 15 分钟会提示冲突，所有提醒可以一次导出。 |
| 一大段实名、退改和入场说明 | 本地增强版可用大模型标出相关原句和行号，方便回到公告核实。 |

**[试试改期示例](https://guyungy.github.io/damaihelper/)**　选 18:00 → 把人数从 2 改到 3，看看限购提示 → 核对后导出日历。也可以保存[这张练习海报](docs/assets/notice.png)，用「识读海报」实测。

[![20 秒演示，核对两份公告、调整人数、检查限购并导出日历](docs/assets/walkthrough.gif)](https://guyungy.github.io/damaihelper/)

[查看静态大图](docs/assets/planner.png) · 示例演出为虚构数据，导出的日历文件会创建真实提醒，请按需导入。

## AI 也会看错，所以每个时间都能回到原文

测试时，OCR 把「演出时间」读成了「壮出时间」。日期读对了，用途却不确定。现在页面会把它留给你选，避免误把演出时间当成开票时间。

![海报在设备上识读，提取字段后人工核对，最后导出日历。可选模型只标注原文。](docs/assets/readme/flow.svg)

**公开版**用 Tesseract.js 在设备上识图，原图不上传。开票和演出时间分开解析，出现冲突时由你选择。**本地增强版**可以额外用 Ollama 查找原句。模型标注可能遗漏改期，不能直接改写计划。

<details>
<summary><b>100 组公告测了什么？</b></summary>

- [文本解析测试](tests/planner.test.mjs)覆盖 4 种日期写法 × 5 个票价 × 5 种限购人数。100 组是合成文本回归用例，不能代表真实海报识别率。
- 日历测试检查 UTC 跨日、长标题换行、文本转义和两次提醒。网页按北京时间解析，请核对目标日历的时区与通知权限。
- [原句校验测试](tests/test_assistant.py)检查模型输出是否能在输入中找到，类别是否与原句匹配。小模型仍可能漏掉关键信息。

[读完整测试记录](docs/evaluation.md)　·　[查看解析代码](site/planner.mjs)　·　[查看模型适配器](tools/assistant.py)

</details>

## 选一种方式开始

**直接用**　[打开网页版](https://guyungy.github.io/damaihelper/)。首次识图会下载约 9 MB 的组件和语言数据。建议先用公开公告，裁掉二维码与个人资料。

**留在自己电脑上用**　下载预览版，解压后按包内 `README.txt` 启动。需要 Python 3.10+，已含简体中文和英文 OCR 模型，无需安装 Node 或显卡驱动。

<a href="https://github.com/Guyungy/damaihelper/releases/download/ai-preview-20261222/DamaiHelper-AI-preview.zip"><img src="docs/assets/readme/download.svg" width="162" alt="下载本地版 ZIP"></a>

<details>
<summary><b>从源码构建，或接入 Ollama / OpenAI 兼容模型</b></summary>

准备 Node.js 22 和 Python 3.10+，在仓库根目录运行以下命令。Windows 可用 `py -3` 替换 `python3`。

```sh
npm ci --ignore-scripts
npm test
npm run build
python3 -m http.server 8788 --bind 127.0.0.1 --directory _site
```

访问 [本地网页版](http://127.0.0.1:8788/)。部署只需要 `_site/`，请勿公开整个仓库目录或直接双击 HTML。

**可选本机大模型**　启动 Ollama 服务后，在另一个终端运行以下命令。

```sh
ollama pull qwen2.5:0.5b
python3 tools/assistant.py --port 8789 --model qwen2.5:0.5b
```

打开 [本地增强版](http://127.0.0.1:8789/)，点击「用 AI 标注公告原句」。也可通过 `--endpoint` 指定支持 JSON 模式且含 `/v1` 的兼容接口，用 `--model` 指定模型。密钥仅通过服务端环境变量 `DAMAI_AI_KEY` 传入。选择远程服务时，点击标注会向该服务发送公告全文，请先确认目标主机并移除私人信息。

</details>

<details>
<summary><b>时间没识别出来、已经改期，或者找不到旧控制台？</b></summary>

- **缺少日期或票价**　建议每行一个字段，写全「开票时间 2027年3月8日 18:00」。当前主要支持中文公告、整元票档和北京时间。复杂海报可以直接手填。
- **演出改期**　保存计划不会自动订阅新通知。请在「我的日历」中编辑，重新核对并导出。外部日历中的旧提醒可能需要手动更新。
- **配置了账号却没有订单**　官网无需票务账号、Cookie 或验证码。原 [React 面板](web-ui/) 与 [Python 控制台](web_server.py) 仅供本地开发演练，完成日志不会产生真实订单。新版拒绝 `dry_run: false` 和 `--real`。[旧版运行说明](web/docs/integration_guide.md)

</details>

## 下次开票前，给自己留个入口

**在仓库右上角点 ☆ Star**，下次朋友往群里发一张海报，就能从 GitHub 的 Stars 列表找到这个工具。

[反馈识读错误](https://github.com/Guyungy/damaihelper/issues/new) · [查看更新](CHANGELOG.md) · [提交改进](https://github.com/Guyungy/damaihelper/pulls)

欢迎贡献合成公告、日历兼容性反馈和无障碍改进。请勿提交含私人信息的截图。提交前运行 `npm test`、`npm run build` 和 `python3 -m unittest discover -s tests`。改动旧面板时请在 `web-ui` 内运行 `npm ci && npm run build`。

[AGPL-3.0](LICENSE) · [第三方组件](site/credits.txt) · 独立开源项目，与票务平台没有隶属关系。
