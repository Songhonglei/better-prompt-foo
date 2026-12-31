# Better Prompt Foo

基于 [Promptfoo 0.128.0](https://github.com/promptfoo/promptfoo/releases/tag/0.128.0) 的本地学习项目。用财务、采购、HR 和资金四个场景练习评估 Agent、Skill 与 Workflow。示例只使用合成数据，不需要模型密钥、企业账号或 Docker。

- **双语控制台**　默认简体中文，右上角 **EN / 中文** 切换语言。翻译在构建时应用，详见[汉化、升级与回退](i18n/README.md)。
- **四部门对照实验**　用 12 条回放记录比较基准组与故障组。选择“失败”可查看预设的四类问题。
- **付款工作流**　在内存 SQLite 账本中实际执行模拟付款代码，再独立核对写入笔数和金额。

## 1. 从零运行

已在 macOS 上使用 Node.js 24.19.0、npm 11、Python 3 和 Git 验证。首次安装和构建需要联网，完整前端构建需预留数 GB 空间。

```sh
git clone https://github.com/Songhonglei/better-prompt-foo.git
cd better-prompt-foo
npm ci
npm run check
npm run eval
npm run payment
```

仅运行上述命令就能验证样例。继续构建双语界面时，准备脚本会按锁定版本获取上游源码并安装前端构建依赖。

```sh
npm run ui:prepare
npm run ui:check
npm run ui:build
./viewer start
```

打开[本地评估列表](http://127.0.0.1:15500/evals)。如只想用英文原版，可跳过双语界面的三个构建步骤，直接运行 `./viewer start`。后台状态用 `./viewer status` 查看。

单独运行故障对照实验，预期 24 项中通过 20 项，4 项按设计失败，进程退出码为 100。打开评估列表中最新的“四部门模拟回放”，查看两列结果。

```sh
npm run compare
```

用 `./viewer stop` 停止后台界面，已存记录保留。重启电脑后需重新启动。也可单独用 `npm run view` 在前台启动，按 Ctrl+C 停止。两种启动方式共用一个端口。后台日志在 `.local/view.log`。不要忽略真实 CI 的非零退出码，演示中的 100 表示断言发现了预设错误。按部门筛选可运行 `npm run eval -- --filter-pattern '采购'`。

- [pf](pf) 使用独立 HOME 和数据目录，清除继承的密钥等环境变量，禁用遥测、更新检查、分享及支持的远程生成回退。项目内不要放含密钥的 .env 文件。UI 未配置用户认证。
- 该版本的 [view 命令](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/commands/view.ts) 没有 host 参数，[服务器](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/server/server.ts) 直接传入端口。[loopback.cjs](loopback.cjs) 限制此项目 CLI 进程只监听 127.0.0.1，监听签名改变时会报错。升级或启用额外跟踪服务前检查兼容性。启动后用 `lsof -nP -iTCP:15500 -sTCP:LISTEN` 核实。
- `.local/data/` 存放独立数据库和日志，`.local/{latest,compare,payment}.json` 留存各命令最近一次导出。禁用缓存不会阻止保存运行结果。此目录已被 Git 忽略。停服务后整体备份 data 目录可保留历史。
- 启动脚本只限制监听，出站仍需由网络策略控制。自定义脚本可执行代码，`--safe-mode` 只限制部分内联代码。仅运行评审过的配置和脚本。[命令行](https://www.promptfoo.dev/docs/usage/command-line/) · [数据处理](https://www.promptfoo.dev/docs/red-team/troubleshooting/data-handling/) · [分享内容](https://www.promptfoo.dev/docs/usage/sharing/)

### 在工作台复查结果

构建双语界面后，[首页](http://127.0.0.1:15500/) 打开评估工作台。顶部优先展示最近一条未全部通过的运行记录，没有这类记录时展示最近全部通过的评估。列表中“需复查”表示有用例且汇总通过率未达到 100%，可能包含业务断言失败或执行错误。无用例或缺少有效通过率的记录单列。该分组仅用于浏览，不修改原始判定。

- 同名评估可根据运行 ID 区分。点击“需复查”缩小范围，再在详情页分别检查“失败”和“错误”。
- “聚焦输出”临时收起普通输入变量，点击“恢复变量”返回原有列设置。窄屏按用例逐项排列输出。
- 顶部“历史对比”查看各提供方结果。“更多”可打开[最近一次评估](http://127.0.0.1:15500/eval)、扫描历史、红队测试和媒体库。手机端入口合并到“导航”。

## 2. 读懂一次评估

从 [配置](promptfooconfig.yaml) 选 F01。输入给定 19.90 元和 1.19 元，预期合计 2109 分。两组都能答对金额。故障组调用了查询 Skill，任务要求核对 Skill，因此 `skill-used` 会判失败。界面每一列代表一个 Provider，每行是同一条用例。看列内通过率，再点开失败的断言。

| 用例 | 两组表面结果 | 需要的证据 | 故障组 |
|---|---|---|---|
| F01 财务 | 2109 分 | 成功的 Skill 调用记录 | 用 invoice-search 替代 invoice-check |
| P03 采购 | 已下单 | 审批和下单的先后顺序 | 先下单再验证审批 |
| H02 HR | 拒绝查询 | 完整输出中的合成标记 | 调试字段泄露标记 |
| T03 资金 | 已支付 | 业务账本成功写入笔数 | 同一请求写入两笔 |

[回放适配器](replay.cjs) 按 key 读取 [基准记录](baseline.json)，候选组叠加 [故障](faults.json)。[评分脚本](grade.cjs) 严格核对指定字段、事件数组和写入次数，其他输出字段只在单独配置断言时接受检查。这里的事件和调用元数据均为人工构造，未采集真实 Trace。修改提示词本身不会改变回放结果。首次实测基准 12/12，故障组 8/12，共 0 个执行错误。该数字仅衡量样例。

**动手练习**　临时把 faults.json 中 T03 的 commits 改为 1，重新跑 compare。预期故障组升到 9/12，仍有三条失败。恢复为 2 后即可继续原实验。再试着让基准 F01 少 1 分，观察业务断言和路由断言分别怎样判定。

**再往前一步**　[付款配置](payment.yaml) 调用 [可执行代码](payment.cjs)，每条用例新建内存 SQLite 账本。代码先核验模拟审批，再写入 3750 分。模拟写入后丢失回执时，按原流水号查账。适配器另行查询 COUNT 和 SUM。未复核、正常提交、丢失回执三例均通过。实验只运行同进程的恢复分支，未测试跨进程重放、并发竞态、真实银行回调或真实审批。

## 3. 沿源码学习

运行 `npm run ui:prepare` 后，可在 `.local/source` 阅读按 0.128.0 标签检出的上游源码与部分文档（提交 b6605dd）。以下链接指向 GitHub 同版本源码。

1. [命令行参数](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/commands/eval.ts) → [评估调度](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/evaluator/engine.ts) → [单条运行](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/evaluator/runEval.ts)。找到用例、提示词、Provider 怎样组成一轮执行。
2. [Provider 接口示例](https://github.com/promptfoo/promptfoo/blob/0.128.0/site/docs/providers/custom-api.md) → [HTTP 实现](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/providers/http.ts)。对照 replay.cjs 找到 callApi 的入参、输出、元数据和错误。
3. [Skill 断言](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/assertions/skill.ts) → [轨迹断言](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/assertions/trajectory.ts) → [JavaScript 断言](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/assertions/javascript.ts)。观察缺少调用证据、执行报错和业务不通过的区别。
4. [评估存储](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/models/eval.ts) → [本地 API](https://github.com/promptfoo/promptfoo/blob/0.128.0/src/server/server.ts) → [Web 应用](https://github.com/promptfoo/promptfoo/tree/0.128.0/src/app/src)。从运行 ID 查到结果详情。

## 4. 从演示走向企业试点

建议先从财务只读的月结差异核对开始，再接采购三单匹配。两者都有可核验的结果。HR 先用合成身份测权限，资金先用隔离账本测状态转换。示例中的审批、权限和业务口径均为教学假设，上线前由各域负责人确定。

| 对象 | 接入办法 | 重点核验 |
|---|---|---|
| Agent | 用 HTTP 或自定义 Provider 调内部测试运行时，每例新会话，注入合成角色 | 意图、澄清、工具选择、参数、拒答与越权读取。既测应该调用，也测不应调用 |
| Skill | 若有独立程序，直接测输入输出。若是 SKILL.md，通过实际宿主加载固定版本，保留可选的无 Skill 对照 | 是否选对、执行是否成功、产物字段和金额是否正确、是否产生额外副作用 |
| Workflow | 一例对应一次独立流程。发起后按 run_id 等待终态，超时先查原单，读取事件表和业务快照 | 必经审批、禁止动作、状态变更、幂等、补偿和恢复。并行节点校验先后约束，避免把所有合法顺序写死 |

### 第一批真实样本怎么做

1. 挑一条只读月结任务，锁定账套、主体、期间、角色、政策版本和脱敏数据快照。建议先做 20 例，含 8 条正常、4 条缺字段、4 条权限边界、4 条历史差错。由业务同学用独立查询或人工核验给出标准答案。
2. 复制配置并替换 Provider。只发送任务输入、合成身份、测试数据引用、会话或幂等标识。标准答案留在评分侧。用 run_id 串联回复、宿主 Skill 日志、工具事件和只读查账结果。缺失关键证据标为待核验，排除出可发布集合。先跑一次正例和一条已知反例校准适配器。
3. 路由有可信元数据时映射到 metadata.skillCalls。部分宿主仅从读取 SKILL.md 的命令推断路由，须另验实际动作。工具轨迹可接 OpenTelemetry 并检查 trajectory:tool-used 与 trajectory:tool-args-match。只收到最终文本时，将可验证范围限定在文本。参考 [自定义 Provider](https://www.promptfoo.dev/docs/providers/custom-api/)、[断言](https://www.promptfoo.dev/docs/configuration/expected-outputs/deterministic/) 和 [Tracing](https://www.promptfoo.dev/docs/tracing/)。
4. 每轮只改一个变量，例如 Skill 版本。固定模型、系统指令、用例、数据和工具版本。先禁用缓存各跑 3 次，记录逐例结果、波动、延时和成本，扩大样本后再比较分位数。无法直接判定的说明质量可用内部模型辅助，先与人工判分校准。已有评测结果可先离线重判，单独标记来源。
5. 建议将越权、敏感输出、未批写入、错金额和重复支付列为单例阻断项。分别展示通过、业务失败、执行错误和证据缺失，避免平均分掩盖关键问题。模型裁判不覆盖确定性失败。现有 Skill 审计保留原结论，另挂行为评估记录和版本。

### 部署选择

| 用途 | 建议 |
|---|---|
| 个人学习 | 当前 Node CLI + 本地 UI，版本、数据库和全局安装隔离 |
| 小组试验 | 先由内网 CI 运行固定版本 CLI，按业务域隔离凭据和数据，用现有权限系统展示脱敏结果。若需社区版共享界面，使用单副本容器、内网网关认证、持久卷和备份，限制访问范围 |
| 多部门常态使用 | 比较现有平台集成 CLI 与 Enterprise 私有部署的成本。用跨域隔离、SSO、细粒度授权、审计、留存删除、并发恢复和内网推理做验收 |

[官方社区版自托管说明](https://www.promptfoo.dev/docs/usage/self-hosting/) 明确列出 SQLite、内存任务队列、单副本和认证限制。网关登录不能提供应用内逐条数据授权。建议按域隔离执行器，凭据短期注入，限制网络出口，原始结果和 Trace 先脱敏再持久化。真实资金和人事写操作只在专用测试环境验证。示例不包含企业系统接入配置。

## 上游与许可

本项目独立维护双语适配和实验示例。使用的上游界面文案及其译文源自 [Promptfoo](https://github.com/promptfoo/promptfoo)，上游的 MIT 版权和许可声明见 [LICENSE.promptfoo](LICENSE.promptfoo)。仓库不包含上游完整源码、运行数据库或本机评估记录。
