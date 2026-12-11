# 房源侧栏原型（会员空间平台 · S1-PROTO-021）

静态 HTML 可点击原型：模拟房态页点击房源色块后打开的 480px 房源侧栏，覆盖房源详情、预留/锁定/释放/延长、并发预留冲突与多种边界状态。

纯静态实现，零第三方依赖、零构建、零后端、零数据库。全部数据为虚构演示数据（园区、房源编号、人名、线索、企业名均为虚构示例），不含任何真实个人信息或企业信息。

## 1. 依赖与运行环境

| 项目 | 要求 |
| --- | --- |
| 运行时 | Node.js 18 或更高（仅测试与截图脚本需要；原型页面本身不需要 Node） |
| 浏览器 | Chromium 内核浏览器（Microsoft Edge 或 Google Chrome） |
| 第三方包 | 无。`node_modules` 不存在，仓库内无 `package.json` 依赖树 |
| 后端服务 | 无。数据来自仓库内的 `app/assets/mock-data.js` |
| 数据库 | 无 |

打开原型（三种等价方式，任选其一）：

1. 直接用浏览器打开仓库里的 `app/index.html`（双击即可，`file://` 协议下全部功能可用）。
2. 或打开 `app/sidebar.html`（单页直开侧栏，配合地址参数直达某个状态）。
3. 或打开 `app/boards.html`（画板总览页，8 块侧栏并排）。

无需启动任何服务，无需执行安装命令。若只想静态托管，把仓库根目录整体拷到任意静态文件服务器下即可。

## 2. 目录结构

```
app/
  index.html              房态页：8 个房源色块 + 右侧 480px 侧栏
  sidebar.html            单页直开侧栏（配合 ?listing= 参数）
  boards.html             画板总览：8 块侧栏并排
  assets/
    domain.js             领域规则（预留天数、延长上限、状态历史、价格换算、权限判定）
    mock-data.js          虚构测试数据（8 个房源、3 个账号、3 条线索）
    mock-api.js           接口桩（服务端状态独立，模拟并发抢占）
    app.js                渲染与交互层
    styles.css            自绘样式（配色对齐 TDesign 基础色板）
tests/
  unit.test.cjs           领域规则单元测试（node --test）
  dom-harness.html        DOM 交互测试台（无头浏览器里真实点击）
  run-dom-tests.cjs       DOM 交互测试运行器
  take-screenshots.cjs    截图生成器
scripts/
  run-all.cjs             一键复跑全部校验并落盘日志
  make-ac-log.cjs         生成 AC 状态同值日志
docs/
  checks/                 测试日志与 AC 状态同值日志
  screenshots/            14 张真实截取截图与清单
  interaction-spec.md     交互说明
```

## 3. 复现全部校验

```bash
node scripts/run-all.cjs
```

预期输出（四步全部成功，进程退出码 0）：

```
[OK] unit-tests  EXIT=0  → docs/checks/unit-tests.log
[OK] dom-tests  EXIT=0  → docs/checks/dom-tests.log
[OK] screenshots  EXIT=0  → docs/checks/screenshots.log
[OK] ac-states  EXIT=0  → docs/checks/ac-states.log

步骤总数: 4  失败: 0
```

单步执行与预期输出：

| 命令 | 预期输出 | 日志 |
| --- | --- | --- |
| `node --test tests/` | `tests 21 / pass 21 / fail 0`，退出码 0 | `docs/checks/unit-tests.log` |
| `node tests/run-dom-tests.cjs` | `用例总数: 63  通过: 63  失败: 0`，退出码 0 | `docs/checks/dom-tests.log` |
| `node tests/take-screenshots.cjs` | `截图总数: 14  失败: 0`，退出码 0 | `docs/checks/screenshots.log` |
| `node scripts/make-ac-log.cjs` | `AC 状态日志: docs/checks/ac-states.log（63 行用例，失败 0）`，退出码 0 | `docs/checks/ac-states.log` |

截图与 DOM 测试需要本机存在 Chromium 内核浏览器。脚本按环境变量 `ProgramFiles`/`ProgramFiles(x86)`/`LOCALAPPDATA` 依次查找 Edge 与 Chrome，找不到时退出码 2 并提示，不会静默跳过。

## 4. 页面与画板对应哪条 AC

| 入口 | 打开方式 | 对应 AC |
| --- | --- | --- |
| `app/index.html` | 房态页点色块 | AC1（4 种状态可切换查看） |
| `app/sidebar.html?listing=vacant` | 空置侧栏 | AC1 |
| `app/sidebar.html?listing=reserved` | 已预留（他人）侧栏 | AC1、AC3 |
| `app/sidebar.html?listing=locked` | 已锁定侧栏 | AC1 |
| `app/sidebar.html?listing=leased` | 已出租侧栏 | AC1 |
| `app/sidebar.html?listing=vacant&modal=reserve` | 预留弹窗 | AC2 |
| `app/sidebar.html?listing=vacant&modal=reserve&days=7` | 预留弹窗（7 天） | AC2 |
| `app/sidebar.html?listing=reserved&now=2026-12-11T20:00:00%2B08:00` | 他人已预留（换算后的剩余时间） | AC3 |
| `app/sidebar.html?listing=reserved_extended` | 已延长 1 次的预留 | AC4 |
| `app/sidebar.html?listing=vacant&conflict=1` | 并发冲突提示 | AC3 |
| `app/sidebar.html?listing=reserved_mine&modal=release` | 释放弹窗 | 范围要求 |
| `app/sidebar.html?listing=photo_missing` | 照片缺失状态 | 范围要求（边界） |
| `app/sidebar.html?listing=history_empty` | 状态历史为空 | 范围要求（边界） |
| `app/sidebar.html?listing=vacant&error=1` | 操作失败报错 | 范围要求（边界） |
| `app/boards.html` | 画板总览（8 块并排） | AC1（画板齐全） |

其它可用参数：`?actor=me|other|supervisor` 切换当前操作人，`?now=<ISO 时间>` 固定「当前时间」以观察剩余时间变化。

## 5. 截图清单与画面内容

全部 14 张截图由 `node tests/take-screenshots.cjs` 用本机无头浏览器真实打开上表页面截取，文件在 `docs/screenshots/`，机器可读清单在 `docs/screenshots/manifest.json`。

| 文件 | 画面内容 |
| --- | --- |
| `01-state-vacant.png` | 空置侧栏：房源基础信息、4 个实景照片位、目录价 24,000 元/工位·月、状态历史 3 条、底部「预留 / 延长预留 / 释放 / 创建报价并锁定」四个按钮 |
| `02-state-reserved.png` | 已预留（他人）侧栏：状态徽标「已预留」，提示区显示预留人「周明轩（演示账号）（他人）」与剩余时间 23 小时 30 分钟，「预留」按钮为灰色禁用态 |
| `03-state-locked.png` | 已锁定侧栏：状态徽标「已锁定」，提示区显示关联报价编号 QT-2026-1187 与「创建报价时自动锁定」说明 |
| `04-state-leased.png` | 已出租侧栏：状态徽标「已出租」，提示区显示租户企业「虚构企业·南屿智能（示例）」与合同到期日 2027-03-31 |
| `05-reserve-modal.png` | 预留弹窗：关联线索下拉（3 条虚构线索）、预留天数 1-7 天共 7 个单选项且默认高亮第 3 项、摘要显示「将被预留 3 天」与到期时间 |
| `06-reserve-modal-7days.png` | 预留弹窗切到 7 天：单选高亮第 7 项，摘要改为「将被预留 7 天」，到期时间顺延 7 天 |
| `07-reserved-other-locked.png` | 他人已预留（把演示当前时间设为 2026-12-11 20:00，剩余时间随当前时间算成 13 小时 30 分钟）：「预留」按钮灰色禁用，底部写明「该房源已被 周明轩（演示账号） 预留，无法再次预留」 |
| `08-extend-disabled.png` | 已延长 1 次的预留：「延长预留」按钮灰色禁用，提示区「延长次数 1 / 1」，底部写明「该预留已延长过 1 次，不能再次延长」 |
| `09-release-modal.png` | 释放弹窗：确认释放房源 甲-A-1207 的预留，展示当前预留人，说明释放后回到空置 |
| `10-conflict-toast.png` | 并发冲突：模拟他人抢先预留后，后提交者看到「已被他人预留」提示条，含预留人与剩余时间 |
| `11-photo-missing.png` | 照片缺失状态：4 个照片位中 2 个显示虚线「照片缺失」提示 |
| `12-history-empty.png` | 状态历史为空：历史区块显示「暂无状态变更记录」空态 |
| `13-error-toast.png` | 操作失败：顶部提示条显示「操作失败：服务暂时不可用，请稍后重试」 |
| `14-boards-overview.png` | 画板总览：空置 / 已预留 / 已预留（本人）/ 已预留（已延长 1 次）/ 已锁定 / 已出租 / 照片缺失 / 状态历史为空 共 8 块 480px 侧栏并排 |

## 6. 领域规则要点

* 预留天数可选 1-7 天，默认 3 天；到期时间 = 提交时刻 + 天数；到期自动释放。
* 同一房源已被他人预留时，预留按钮置灰并显示预留人与剩余时间。
* 两人同时预留时，后提交者看到「已被他人预留」提示（接口桩先做并发检查，不做前端写死）。
* 延长预留最多 1 次；只有预留人本人可延长；达到上限后按钮置灰。
* 释放仅预留人或主管可操作。
* 创建报价时自动锁定房源，侧栏显示关联报价编号。
* 状态历史保留最近 10 条，展示时间、操作人、状态变化。
* 金额以「分」为整数存储，展示时换算为元；目录价支持按工位·月与按平方米·月两种计价。

完整交互说明见 `docs/interaction-spec.md`。

## 7. 对接点（mock 先行）

本单交付的是 Stage i 可点击原型，无后端与数据库。数据与并发行为由仓库内的接口桩 `app/assets/mock-api.js` 承担。后续后端工单落地时，只需替换这一层适配器，领域规则 `app/assets/domain.js` 与页面 `app/assets/app.js` 不改。

| 对接点 | 桩里的实现 | 生产实现应为 |
| --- | --- | --- |
| 房源快照 | `ProtoApi.snapshot(listingKey)` | 房源详情查询接口 |
| 预留 | `ProtoApi.reserve(key, payload)` → 冲突时返回 HTTP 409 + `ALREADY_RESERVED` + 预留人 + 剩余时间 | 房源预留接口，服务端在同一事务内做并发检查 |
| 延长预留 | `ProtoApi.extend(key, payload)` | 预留延长接口，服务端校验延长上限与预留人身份 |
| 释放 | `ProtoApi.release(key, payload)` → 无权时返回 HTTP 403 + `FORBIDDEN` | 预留释放接口，服务端校验预留人或主管 |
| 锁定 | `ProtoApi.lock(key, payload)` | 创建报价接口，成功即锁定并回传报价编号 |
| 并发演示 | `ProtoApi.simulateConcurrentReserve(key, opts)` | 无需生产实现，仅原型演示用 |

桩里保留了 HTTP 状态码与业务错误码（`INVALID_DAYS` / `ALREADY_RESERVED` / `NOT_VACANT` / `EXTEND_LIMIT_REACHED` / `EXTEND_NOT_OWNER` / `NOT_RESERVED` / `FORBIDDEN` / `SERVER_ERROR`），可直接作为后端接口契约草案。

金额字段当前以「分」为整数（`priceCents`）传入领域层，展示层统一换算为元，符合平台统一技术约定。

## 8. 证据目录

| 路径 | 内容 |
| --- | --- |
| `docs/checks/unit-tests.log` | 21 条领域规则单元测试的完整输出与退出码 |
| `docs/checks/dom-tests.log` | 63 条 DOM 交互用例的完整输出与退出码 |
| `docs/checks/screenshots.log` | 14 张截图生成的完整输出与退出码 |
| `docs/checks/ac-states.log` | AC 状态同值日志：AC / 状态项 / 期望值 / 实测值 / 证据文件 |
| `docs/checks/ac-states-run.log` | `make-ac-log` 步骤的运行输出与退出码 |
| `docs/checks/dom-tests.json` | 63 条 DOM 用例的机器可读结果 |
| `docs/screenshots/` | 14 张 PNG 与 `manifest.json` 清单 |
| `docs/interaction-spec.md` | 交互说明 |