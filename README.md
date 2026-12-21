# DamaiHelper AI

**把演出海报变成开票提醒。** 识读公告、核对改期、算多人预算，再把提醒导入手机日历。可以直接体验，不需要账号、Python 或显卡。

[**在线体验**](https://guyungy.github.io/damaihelper/)　·　[**模拟选票**](https://guyungy.github.io/damaihelper/#lab)　·　[**下载样例图**](docs/assets/notice.png)　·　[**☆ 在 GitHub 点 Star**](https://github.com/Guyungy/damaihelper)

喜欢这个项目？登录 GitHub 后，在仓库页点击 **Star** 收藏。已经显示 **Starred** 就收藏好了。全部功能均可免费试用，无需先点 Star。

[![用示例对照改期通知，选择 18 点，核对预算并导出日历](docs/assets/walkthrough.gif)](https://guyungy.github.io/damaihelper/)

[静态截图](docs/assets/planner.png) · [更新记录](CHANGELOG.md) · [技术与评测](docs/evaluation.md) · [反馈问题](https://github.com/Guyungy/damaihelper/issues)

## 跟着做一遍

1. 在[体验页](https://guyungy.github.io/damaihelper/)对照左侧两条通知。示例里的虚构演出把开票时间从 12:00 改到 18:00，选择后者。
2. 两人预算 1,500 元时，680 元一张共 1,360 元，备选 480 元。改成三人可以看到限购提示。计算只考虑票面价格，实际库存未知。
3. 核对原文并勾选确认。导出 .ics 并导入日历，检查当地时区和提前 30 分钟、5 分钟的提醒。示例会创建虚构事件，不需要时可取消导入。
4. 换自己的演出时点击「识读海报」，或选择「粘贴新公告」并重新提取。看不清的文字请先修正。保存多份计划可检查开票时间冲突，复制计划可发给同行人。

## 常见问题

**能自动买票吗？需要配置票务账号吗？**

官网不接入平台、不代购、不代付。模拟选票使用虚构场馆，仅用于比较票档、练习备选方案。无需填写账号、证件号、Cookie 或验证码。购票及规则以官方渠道为准。

**为什么演练显示完成，账户里却没有订单？**

本地 Web 控制台和 CLI 只做演练。完成表示模拟步骤结束，不代表锁票或下单。新版拒绝 `dry_run: false` 和 `--real`。从老版本升级后请重新构建本地面板。

**图片会传出去吗？为什么时间空着？**

公开版通过浏览器下载 Tesseract.js 和简中、英文识别模型，图片识别在设备上进行。请只使用公开公告。缺少年份、存在多个候选或无法判断用途时，需要手动补全或选择。建议每行一个字段，日期写完整，如「开票时间 2027年3月8日 18:00」。目前主要支持中文公告的整元票档及北京时间。无法识别任意版式。

**保存后会自动追踪改期吗？**

不会。计划字段仅存于当前浏览器，不保存原图或公告全文。粘贴新通知后请重新核对，修改已保存计划时从「我的日历」点编辑。外部日历中的旧事件可能需要手动更新。

## 在本机运行

Node.js 22、Python 3.10+。从项目根目录运行以下命令。

```sh
npm ci --ignore-scripts
npm test
npm run build
python3 -m http.server 8788 --bind 127.0.0.1 --directory _site
```

浏览器打开 http://127.0.0.1:8788/ 。Windows 可使用 `py -3` 替换 `python3`。部署只需要构建后的 `_site/`，不需要公开仓库目录。不要直接双击源码中的 HTML。

### 可选的本地大模型标注

公开版使用本机 OCR 和规则提取。本地增强版可以让模型找出与开票、场次、入场、限购和退改有关的原句。结果附带行号，可能漏掉改期通知，不会直接更改日历。

在完成构建后，另开一个终端使用以下命令。示例需要本机已有 Ollama 服务。

```sh
ollama pull qwen2.5:0.5b
python3 tools/assistant.py --port 8789 --model qwen2.5:0.5b
```

打开 http://127.0.0.1:8789/ 并点击「用 AI 标注公告原句」。也支持接受 JSON 模式的 OpenAI 兼容接口，用 `--endpoint` 指定含 /v1 的基址，用 `--model` 指定模型。密钥仅通过服务端环境变量 `DAMAI_AI_KEY` 传入。选择远程模型时，点击后会向该服务发送公告全文，请确认目标主机并删除个人信息。

### 旧版开发控制台

原 React / Python 面板仍在 [web-ui](web-ui/) 和 [web_server.py](web_server.py)，仅供本机开发与历史演示。[旧版运行说明](web/docs/integration_guide.md) 与上方免安装网页分开维护。旧版 UI 截图和历史脚本不代表当前在线功能。

## 贡献

欢迎提供不含个人信息的合成公告、OCR 纠错、日历兼容性反馈和无障碍改进。提交 PR 前运行 `npm test`、`npm run build` 和 `python3 -m unittest discover -s tests`。改动旧面板后请在 web-ui 中运行 `npm ci && npm run build`。

[AGPL-3.0](LICENSE) · [第三方组件](site/credits.txt) · [Star 历史](https://star-history.dera.page/#Guyungy/damaihelper&type=date)

独立开源项目，与票务平台没有隶属关系。
