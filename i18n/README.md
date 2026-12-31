# 本地双语界面维护

本机 [Promptfoo](http://127.0.0.1:15500/) 默认显示简体中文。右上角 **EN** 切换为英文，**中文** 切回。偏好通过浏览器 localStorage 的 `promptfoo.lab.locale` 保存，语言标识为 zh-CN 和 en。切换会重载当前网址。页面收到输入事件后，切换前会要求确认。请先保存表单，特别是只改过选项或上传过文件的页面。

## 实现与验证范围

针对 Promptfoo 0.128.0，基准提交为 `b6605ddad940b7768fcfae9a18258ca550fbaf2a`。这是本地前端改版。上游检出目录、npm 发布包和 CLI 评估命令保持原样。双语界面复用现有数据库，不需要迁移数据。当前构建目录为 `.local/ui-work`，本地运行副本为 `.local/ui-0.128.0`。脚本仅在 view 命令且版本匹配时选择该副本。

- [词典](zh-CN.json) 按规范化英文原文索引。本次扫描 351 个 TS/TSX 源文件，提取 2772 条去重文案，2495 条具有中文译文，277 条保留原文。后者包括模型名、环境变量、函数名、代码示例和内部状态值。计数限于提取规则识别的条目，无法据此推断所有运行状态的覆盖率。
- [生成器](catalog.mjs) 通过 Babel 语法树定位界面文字，生成带语言条件的 React 源码。只处理识别出的源码常量。提示词、用户输入、原始回复、服务端返回的诊断、插件数据和断言证据可以继续显示英文。没有浏览器自动翻译或外部翻译服务。
- [接入点](anchors.mjs) 包含语言开关、窄屏布局、日期与筛选标签。结构定位必须唯一，找不到或不唯一时停止构建。UI 文案变化、校验失败或编译失败时不发布新资源。
- 用“评估”表示 Eval，用“断言”表示 Assertion，用“提供方”表示 Provider（包括模型、API 和脚本）。Failure 表示不通过，Error 表示运行错误。红队测试中的 Strategy 译为测试策略，Policy 表示约束策略。模型审计的“未发现问题”和“检查覆盖不完整”应分开判读。
- [浏览器测试](smoke.py) 使用本机 Python Playwright 和 Chromium 临时配置，阻止第三方请求。覆盖主要路由、双语切换与持久化、输入取消保护、5 种宽度下导航控件的边界及重叠检查。有本实验的 compare.json 时还核对原始证据、筛选和表格设置。测试不执行真实红队、模型扫描、付费调用或第三方登录。

## 复现和升级

在仓库根目录运行。全新工作副本先运行 `npm ci`，然后用 `npm run ui:prepare` 获取同标签源码并按上游锁文件安装构建依赖。需要 Git、Node.js 和 npm。初次准备需联网和数 GB 空间，现有工作副本无需重复准备。

```sh
npm run ui:lint
npm run ui:check
npm run ui:build
./viewer start
```

如需运行浏览器测试，请在 Python 3 的虚拟环境安装 Playwright 和 Chromium。先运行 `npm run compare` 生成两组模拟结果，可增加对筛选和原始证据的检查。

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install playwright
python3 -m playwright install chromium
npm run ui:test
```

首次创建双语运行副本时，如已在运行官方界面，请先执行 `./viewer stop` 再启动。对同版双语界面的更新会先复制带哈希的资源，最后替换入口 HTML，刷新页面即可。上游 Vite 构建会提示未来配置加载方式及部分动态导入分包问题，当前构建通过。

1. 升级时先建立独立实验副本，保留当前可用目录、锁文件和数据库备份。用 `npm install --save-exact promptfoo@目标版本` 固定新版本，在新副本执行 `npm run ui:prepare`。新版本单独使用测试数据库和端口，避免旧版读取已经迁移的数据。确认依赖来源、Node 要求和新版监听方式。
2. 执行 `npm run ui:check`。新版本首次检查预期会被拦下。查看 `.local/translation-diff.json` 中的新增、移除、源文件变化和引用位置变化，结合 `.local/messages.json` 查找上下文。核对语言开关、默认值、按钮动作、动态复数、配置序列化和原始证据。对于未提取的文案，先扩展提取规则，避免处理任意业务数据。
3. 更新词典，保留所有模板占位符、技术标识和单位。核对变化后运行 `node i18n/catalog.mjs --record-reviewed` 更新基准。此命令会接受当前源码及引用位置的变更，不能用作通用的跳过检查选项。
4. 再运行上面的检查、构建和界面验收，必要时修改 smoke.py 中的本机测试端口。复核英文对照、中文断行、键盘及暗色主题，确认通过后再切换。若上游已有原生国际化功能，优先评估移植词典并删去对应接入点。

## 回退

只想看英文时点击右上角 **EN**。如果双语界面异常，在仓库根目录运行以下命令，下一次启动将直接使用同版本 npm 原版界面。

```sh
./viewer stop
touch .local/use-official-ui
./viewer start
```

恢复双语时先停服务，移除 `.local/use-official-ui` 标志文件后重新启动。此操作不改评估数据，也不会安装额外的 ModelAudit 命令行工具。
