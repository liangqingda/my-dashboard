# My Dashboard

个人工作台。首页以独立小卡片聚合各类信息，目前包含本机服务卡片；服务页提供启停、重启、部署、实时日志、快捷命令及最近操作；英语页把 learn-english 仓库里的全部学习记录做成可搜索的索引卡。

## 技术栈

- React 19 + TypeScript + Vite
- UI：Mantine（`@mantine/core`、`@mantine/hooks`），图标 `@tabler/icons-react`
- 路由：`react-router`
- 规范：`@liangqingda/eslint-config`、`@liangqingda/tsconfig`
- 样式：SCSS，`.scss` 默认按 CSS Module 使用（由 vite 插件隐式处理）

## 环境

使用 Node.js 24+、pnpm 11；本机 agent 使用 macOS/Linux 的 `ps`、`pgrep` 和 `lsof`。数据库命令在服务清单中按当前电脑配置。

## 脚本

```bash
pnpm dev              # 本地开发（默认端口 3000）
pnpm start            # 后台起 agent + dev（复用 scripts/auto-start.sh，已在运行的不重复起）
pnpm stop             # 停止 agent 与 dev
pnpm typecheck        # 类型检查
pnpm lint             # ESLint + 目录结构 + 样式排版 + import 分组 + Markdown 往返
pnpm check:structure  # 仅目录结构检查
pnpm check:scss       # 仅样式排版检查（共享包 CLI liangqingda-check-scss）
pnpm check:imports    # 仅检查页面 / 组件 / 布局目录内部是否用了相对路径
pnpm component:new <路径> # 生成合规组件（index.tsx + index.scss）
pnpm test             # 单元测试 + 隔离 agent 的 HTTP/进程集成测试
pnpm test:e2e         # 浏览器交互和响应式布局回归测试
pnpm build            # 类型检查 + 构建
pnpm preview          # 预览构建产物（本机接口与 dev 等价，可直接当日常形态用）
```

`lint` 依次跑 `eslint .` → `check:structure`（目录结构）→ `check:scss`（样式排版）→
`check:imports`（页面内部引用）→ `check:md`（Markdown 往返）；提交代码前 pre-commit
钩子会自动执行 `pnpm lint && pnpm typecheck`，不合规直接拦截提交。

分工（大部分规则已上提到共享包，本仓库只留项目特有部分）：

- import 的分组、组间空行、`@/pages/**` 排最后、值导入里的 `type` 需单独成句：由
  `@liangqingda/eslint-config` 的 `react-typed` 强制，`eslint.config.js` 不再覆写 `import/order`。
- 样式排版（块间空行 / 选择器列表 / 行尾空格）：由共享包的零依赖 CLI
  `liangqingda-check-scss src` 校验（`pnpm check:scss`）。
- `scripts/check-imports.mjs` 保留两条 ESLint 表达不了的规则：页面 / 组件 / 布局目录
  内部必须用相对路径；`dependencies` 里每个包都要在源码里真的被 import。
- `scripts/check-structure.mjs` 是项目事实（`features` 废弃、菜单页布局），不上提。

## 本机服务 agent

「服务」页展示并启停本机各开发服务（如 my-dashboard、postgres、redis）；根路由 `/` 直接跳到服务页，
不再有概览页。
浏览器无法直接操作本地进程，因此由本地 agent（`agent/server.mjs`，零依赖 Node HTTP
服务，仅监听 `127.0.0.1:8787`）负责探测、启停与编译状态判定；前端通过 Vite 的
`/api` 代理访问它。

使用方式：

```bash
pnpm start      # 后台起 agent + dev，一条命令起全套
pnpm stop       # 停止 agent 与 dev
```

也可以只跑 `pnpm dev` 前台起前端；需要 agent 时补一条 `pnpm start`，已在运行的
进程不会重复起。前端需要时还会通过 `/api/agent/start` 中间件自动拉起 agent，所以只跑
前端也能用服务页。这套中间件在 `pnpm preview` 下同样生效（见「生产构建」）。
`pnpm start` / `pnpm stop` 不要写成 `pnpm up`——`up` 是 pnpm 的内置 `update` 别名。

服务清单在 `agent/services.json` 登记（名称、工作目录、端口、启停命令、
编译成功/失败标记）。新增服务：往数组里加一条配置，重启 agent 即可。
可配置 `deployedUrl` 为部署后的网页地址，服务卡片会显示「线上网页」按钮，
在新标签页打开；本地服务停止或 agent 离线时仍可访问。
承载当前页面的服务（工作台自身）在配置里加 `stopDisabled: true`：状态接口把它返回成
`canStop: false`，卡片上的「停止」换成「重启」，agent 也会拒绝单独的停止请求——它一停，
这个页面就打不开了。重启自身时页面到 dev server 的代理会被一起切断，前端按「连接断开」
处理：等 dev server 重新上线后自动刷新状态，而不是报重启失败。

进程归属按实际监听端口校验。Node 开发服务同时校验可执行文件和项目工作目录；
PostgreSQL、Redis 等服务通过 `executable` 配置指定绝对可执行文件路径。
不会再通过 `node_modules/` 或 `scripts/dev.mjs` 的全局子串匹配终止进程。
`launcherScript` 可配置项目内的开发编排脚本（如 `scripts/dev.mjs`），只会在已确认
监听进程的祖先链中查找它。需要由 brew 等工具管理的服务继续使用 `stopCmd`，
停止失败返回错误，不会强行杀掉外部托管的数据库。

运行日志位于 `agent/logs/<serviceId>.log`，部署日志单独位于
`agent/logs/<serviceId>-deploy.log`，部署输出不会改变运行服务的编译状态。
日志尾部按字节分块读取（最多 256 KiB / 1000 行）；每 30 秒检查轮转，超过
5 MiB 时复制归档并截断原文件，保留 3 份归档。该方式保留运行进程的写入描述符；
复制与截断瞬间可能丢失少量并发写入。启动期间暂缓轮转且禁止清空日志。

服务状态不再后台定时轮询：进入页面、页面重新可见 / 窗口聚焦、以及点页面标题右侧的刷新图标时
各取一次状态；只有「有服务在启动 / 部署 / 操作中」时才短暂按 1 秒刷新，空闲即停。
展开的日志每 2 秒更新，收起后停止读取。
页面标题右侧的刷新图标会通知当前页面重新取数（服务、英语都已订阅）：点下先转圈，
等页面取完数再提示「已刷新」，失败提示「刷新失败」，页面没有订阅刷新时提示「无需刷新」；
服务页在线时即靠它取数，不再单设按钮；只有离线后才显示「重新连接」入口。
同一排图标里的全屏按钮由 `MenuContentLayout` 自己持有：只把页面根元素铺满视口放大展示空间，
内容不变，再点一次或按 Esc 退出。服务页标题栏不再放自定义按钮，重启 agent 挪到了它自己那条
运行时条目上（见下）。
最近操作与全局快捷命令通过服务统计旁的按钮打开弹窗，快捷命令在打开时读取，支持刷新及点击复制。
离线时保留旧数据及更新时间，禁用服务操作；恢复连接后，已打开的快捷命令弹窗自动重新加载。
最近操作存放于当前浏览会话的 sessionStorage（最多 8 条）。

服务清单顶部另有三条「运行时」条目，展示页面自身依赖的宿主而不是登记服务：页面宿主
（dev 3000 / preview 4173，以及这次的访问来源）、本机 agent（8787 在线状态）、入口层
（443 转发 / 80 跳转 / `.certs` 证书）。数据来自宿主的 `GET /api/runtime`
（`scripts/vite/runtime.ts`，不经过 agent，agent 离线时宿主与入口层照样显示），
进页面取一次，标题栏刷新时与服务状态一起重取；没有本机接口的静态托管下显示「不可用」。
这三条没有启停：宿主停掉页面就没了，入口层由 launchd 托管。能做的操作各自挂在那一行右侧——
「页面宿主」的「构建」调 `POST /api/build` 跑一次生产构建（同一时刻只跑一个，成功后刷新
页面生效，不用重启 preview），「本机 agent」的「重启」重启 agent 并重取状态，入口层没有按钮。

所有 agent 请求都会验证 Host 和浏览器 Origin，写操作还需携带进程会话令牌。
前端自动调用 `GET /api/session` 建立会话，通过 `X-Dashboard-Token` 发送令牌，
agent 重启后自动更新令牌。未提供正确令牌的写请求和不可信来源均返回 403。
带本机接口时，若旧 agent 缺少会话接口，前端会先通过 Vite 升级 agent，再继续原操作；
升级入口检查健康接口的 `protocolVersion`，使用现有令牌重启已支持认证的版本。
升级过程中的连接断开通过只读探测确认恢复，不重复发送重启命令。
Vite 的 agent 启动入口要求同源 Origin 和 `X-Dashboard-Request: 1`。
默认允许 localhost / 127.0.0.1 的 3000、4173 页面以及 `[::1]:3000`；可通过
`AGENT_ALLOWED_ORIGINS` 指定逗号分隔的完整来源列表。Vite 固定使用 3000，
端口冲突直接报错，避免控制页悄悄换端口。

agent 还支持 `AGENT_PORT`、`AGENT_HOST`、`AGENT_START_TIMEOUT`，以及供隔离环境
使用的 `AGENT_CONFIG_FILE`、`AGENT_LOG_DIR`。Vite 代理固定连接 127.0.0.1:8787，
修改 agent 地址时应同时调整 Vite 配置。

agent API：

```
GET  /api/session              获取当前进程的写操作令牌
GET  /api/health               健康检查
GET  /api/services             所有服务状态（运行态 / 编译状态 / 日志尾部）
GET  /api/services/:id/log     日志尾部（?lines=N）
POST /api/services/:id/start   启动服务
POST /api/services/:id/stop    停止服务
POST /api/services/:id/restart 原子化停止并重新启动
POST /api/services/:id/deploy  异步部署
POST /api/services/:id/log/clear 清空日志（?kind=service|deploy）
POST /api/agent/restart       重启 agent
```

## 回归测试

`pnpm test` 仅操作临时目录、动态分配的端口和测试自己创建的进程，不启停清单中的真实服务。
浏览器测试使用模拟 API，覆盖停止失败、会话续期、部署完成、日志更新、离线恢复、
320 / 390 / 768 / 1024 / 1440px 布局以及主题持久化。

首次运行浏览器测试前安装 Chromium：

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

也可使用已安装的 Chrome：

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' pnpm test:e2e
```

页面截图与测试失败时的 trace 存放于已忽略的 `test-results/`。

## 英语页

「英语」页只展示同级目录 `../learn-english` 仓库 `learning-record-notes/<category>/` 下的
Markdown 笔记（目录名与文件名前缀一致）：分列看板，一列一类，列有哪些、列标题与列顺序都由记录仓库的分类清单决定（见下），
整页不滚动、每列各自纵向滚动，列内按「笔记更新时间」倒序；列表只露出文件名，点文件名在弹窗里看全文。
右上角图标可切到表格平铺（按分类 / 更新时间排序），每行末尾的「操作」列有一个复制图标，
点一下复制这一篇的相对路径（`learning-record-notes/<category>/<文件名>`，相对记录仓库根目录）。

**分类不由本项目定义**：每篇的分类键取自正文基础信息表里的「记录 ID / 试卷 ID」前缀
（`errors:foo` → `errors`；正文没有这一行时回落成文件名第一个 `-` 之前的部分）。分类的中文标题、
列顺序与「是否展示」（`hidden`，套题就是 hidden）来自记录仓库的 `learning-record-notes/categories.json`。
记录仓库加一个分类，这里自动多一列，不需要改代码；笔记里出现、但清单没声明的分类按键名追加成列，
不会被静默丢掉。

数据不经过本机 agent，由 Vite 插件 `scripts/vite/english-notes.ts` 直接读盘：

- 带本机接口时：`GET /api/english/notes` 每次请求实时读取各分类子目录里的 `*.md`（不读目录根下的
  `categories.json` / `README.md`），返回**列表摘要**（相对路径 + 分类键 + 目标知识点 + 笔记更新时间）与
  `categories.json` 的分类清单，写完新笔记刷新页面即可看到，无需重启服务；
  `GET /api/english/notes?name=…` 只返回这一篇（摘要 + 正文），弹窗打开时用它取正文。
- 保存：`PUT /api/english/notes`（body `{ name, content }`）写完再自动提交记录仓库；
  路径必须匹配 `^([a-z]+)/\1-([a-z0-9][a-z0-9-]*)\.md$` 形态（分类目录与文件名前缀一致，与记录仓库
  `check_note.py` 同一口径：分类键小写字母、slug 只用小写 ASCII 字母 / 数字 / 连字符，中文主题在源仓库
  要意译成英文短语）且解析后仍落在该分类目录内，否则 400。
- 纯静态托管：索引（分类清单 + 每篇摘要）写成 `english-notes.index.json`，每篇正文单独落成
  `english-notes/<category>/<文件名>`，按需取（只读快照）。
- 列表只带摘要，正文不随列表下发：打开某一篇时才按名取。弹窗先出来，正文
  **超过 200 ms 还没到**才亮加载态（快到的情况直接填正文，不闪一下转圈）。
  摘要里的三个派生字段（分类键、目标知识点、笔记更新时间）由插件读盘时解析好，前端不再扫正文。
- 列表按「笔记更新时间」倒序（正文基础信息表里的时间优先，缺失时用文件 mtime）。

记录仓库不在 `../learn-english` 时，用环境变量指定绝对路径：

```bash
ENGLISH_RECORDS_DIR=/path/to/learn-english pnpm dev
```

读写之前先核对记录仓库根的 `contract.json`：它声明契约版本、Python、笔记目录、分类清单与写 / 删两个命令。
`pnpm dev` 启动时对不上只打 warn，英语接口每次请求返回 500 + 原因（服务页等其它页面照常可用，补上文件后
无需重启）；`pnpm build` 直接失败，不把读歪的快照发出去。记录仓库改这些值必须同时把 `contractVersion` +1。

Markdown 弹窗预览统一使用公共组件 `src/components/modals/MarkdownPreviewModal`
（选型见 `docs/ui-components.md`，行为见 `src/components/modals/MarkdownPreviewModal/README.md`）：文档排版、表格与 `<details>` 折叠块、header 标题左侧的上一个 / 下一个、
`←` / `→` 快捷键，弹窗左侧固定的标题目录 sidebar，header 右侧的「复制相对路径」按钮，以及把框体
铺满视口（再点或 Esc 退出）的全屏按钮都在组件内；页面只决定相邻文档是谁、这一篇的相对路径是什么。
全屏是记住的偏好（存 `localStorage`），换篇、关掉重开、刷新页面后再打开都保持上次的样子。

弹窗没有 footer：编辑 / 预览 / 保存与关闭全在 header 右侧的图标按钮里（tooltip 说明含义），
编辑能力由页面注入（公共组件只给插槽，未定制时点编辑会提示
用 `.claude/skills/personalize-edit-markdown` 定制）。英语页注入的是块级编辑器（表格可删行 / 加行、格子可改，其余块直接改
源码），保存后写回源文件，并由同一个 Vite 中间件把该文件提交到记录仓库——只 stage 这一个文件，
提交信息半固定为 `docs(notes): 手动编辑 <文件名>`，正文说明来源；内容无变化不产生空提交，
提交失败不阻断保存，原因会显示在 header 的保存状态提示里。保存成功后只重新取这一篇。
上一篇 / 下一篇是换文档，不重挂弹窗也不退出全屏；换篇的复位（保存提示按标题失效、正文滚回顶部）
由组件自己处理，页面不要用 `key` 重挂弹窗。

编辑中若有未保存改动，点返回箭头（退出编辑）会先在 header 二次确认；编辑态标题目录仍可点，
由编辑器把对应块滚进视野，并高亮最近跳过去的那一节。编辑 / 草稿预览时刷新与全屏按钮不出现，
**弹窗也关不掉**（关闭按钮不渲染，Esc / 点遮罩只会弹一条「先退出编辑」的提示），退出编辑只能走
header 里的返回箭头，退出后关闭才恢复。
表格能否做成行 / 单元格矩阵由 `isStructuredTableSafe` 判定，含内联标签、`<thead>`、
`<tr>` 属性、嵌套表格、实体的表格整表降级为源码编辑，避免往返丢结构。

解析与回写的往返自检在仓库里（`pnpm check:md`，夹具见 `scripts/fixtures/md/`），
已验证「原文 → parse → serialize」逐字一致、删行 / 加行只动目标行。

## 生产构建（pnpm preview）

`pnpm build && pnpm preview` 是日常可用的形态：没有 HMR 与 sourcemap，前端是 production 构建，
本机接口、笔记读写、程序坞能力与 dev 一致。

前端不再用 `import.meta.env.DEV` 判断能力，改为启动时探测 `GET /api/capabilities`：
带本机中间件的宿主回 `{ local: true }`，纯静态托管探测失败即按只读处理。
同一份 dist 因此在 dev、preview、静态托管三种宿主下都自洽。

dev 与 preview 共用同一批中间件（`scripts/vite/*` 用 `bothServers` 同时挂两个钩子）；
preview 没有 `server.proxy`，由 `scripts/vite/agent-proxy.ts` 把 `/api` 转发给本机 agent，
它排在插件数组最后，只接手前面几个插件没应答的路径。契约与落点见 `docs/local-capability.md`。

### 自定义域名（dashboard.com）

本机把构建产物跑在 `https://dashboard.com`，不带端口号。

**必须是 https**：http 打开自定义域名不算安全上下文，`crypto.randomUUID`、`navigator.clipboard`
这类 API 会直接缺失；dev 的 localhost 恰好是安全上下文，所以这个问题只在看构建产物时暴露。

1. `bash scripts/install-port-forward.sh`：首次运行会生成 `.certs/` 自签证书（已 gitignore），
   再装一个 launchd 守护进程——443 转发到 preview 的 4173，80 一律 301 到 https。装一次即可，
   开机自启、崩溃自恢复。
2. 信任证书（只需一次）：
   `security add-trusted-cert -r trustRoot -k ~/Library/Keychains/login.keychain-db .certs/dashboard.com.pem`
3. `pnpm build && pnpm serve`：重启本机 agent 让它读到新的来源白名单，再起 preview。
4. 打开 `https://dashboard.com`。

`vite.config.ts` 的 `preview.https` 读 `.certs/` 下的证书；文件缺失时自动退回 http（clone 下来能直接跑）。

四处必须显式放行，否则会被拦或走错地方：

| 环节 | 配置 | 不过会怎样 |
| --- | --- | --- |
| Vite 预览的 Host 校验 | `vite.config.ts` 的 `preview.allowedHosts` | `Blocked request. This host (...) is not allowed` |
| agent 的来源白名单 | `scripts/serve.sh` / plist 里的 `AGENT_ALLOWED_ORIGINS` | 接口回 403 |
| 域名解析 | ClashX Pro 配置里的 `hosts` | 解析成公网 IP，打开的是真的 dashboard.com |
| 证书信任 | 用户钥匙串 | 浏览器证书警告（点「继续」后仍是安全上下文） |

`preview.host` 固定为 `127.0.0.1`：默认的 `localhost` 会绑到 IPv6 的 `::1`，与 `/etc/hosts` 的 IPv4 记录对不上。
`AGENT_ALLOWED_ORIGINS` 是整体替代默认白名单而不是追加，所以脚本里把默认的 3000 / 4173 一并写了。

本机开着 ClashX Pro（TUN + fake-ip），`/etc/hosts` 会被它绕过，真正生效的是 Clash 配置里的
`hosts` 映射再加一条 `DOMAIN,dashboard.com,DIRECT`。订阅更新会覆盖这两行，此时跑
`bash scripts/fix-clash-host.sh` 重新加上并重载。`dashboard.com` 是真实站点，加了映射后本机就打不开公网那版了。

### 开机自启

三个进程分别由 launchd 托管，各装一次就够：

| 进程 | 安装命令 | 域 | 说明 |
| --- | --- | --- | --- |
| 443 转发 + 80 跳转 | `sudo bash scripts/install-port-forward.sh` | system | 特权端口，只能系统级 |
| agent（8787） | `bash scripts/install-autostart.sh` | gui | 随登录启动 |
| preview（4173） | 同上（一次装两个） | gui | 随登录启动 |

两个 gui 级服务带 `KeepAlive`，进程被杀或被拖垮后会被自动拉起。`scripts/autostart-preview.sh`
是给 launchd 的入口：不重启 agent、不依赖 pnpm（launchd 的 PATH 很干净，nvm 的 node 要在脚本里加）。

LaunchAgent 只在用户登录后才运行，没开自动登录时需要先登录一次。
`pnpm start` / `auto-start.sh` 仍然只用于手动起 dev 全套（3000），与自启的 preview 互不干扰。

## 目录结构

```
.husky/               # git 提交钩子（pre-commit 跑 lint + typecheck）
agent/                # 本机服务 agent（server.mjs、services.json、logs/）
scripts/              # 工程脚本（结构检查、组件脚手架）
src/
  layouts/            # 布局（BasicLayout / Header / Sidebar / MenuContentLayout）
  pages/              # 页面，页面代码与它的 components / hooks / utils 就近放在同一目录
    <Page>/           # 一个菜单页一个目录；清单以 src/pages 目录与 Sidebar 的 navItems 为准
    <Page>/<Name>/    # 页面自己的子组件 / hooks / utils 就近放页面目录，不跨页上提
    Errors/           # 404（非菜单页）
  services/           # 服务数据层（api / provider / types / hooks），跨页面共用
  components/         # 公共组件，按类型分目录：modals / buttons / tables / fields / panels / texts / feedback
  utils/              # 公共纯函数（清单以 src/utils 目录为准）
  styles/             # 全局样式与 design tokens
```

## 约定（由工具强制，不只靠自觉）

跨文件的细则见 `docs/`（页面布局 / 代码拆分与命名 / 公共能力复用 / UI 组件 / Markdown 编辑 /
本机数据链路 / 自检清单）；**只属于某个组件 / hook 的规格写在该目录的 `README.md`**
（如 `src/components/modals/MarkdownPreviewModal/README.md`）。入口只有一份 `AGENTS.md`（硬约束 + 索引），
根目录的 `CLAUDE.md` 是指向它的软链，供只认这个文件名的 Claude Code 读取。下面是其中被工具强制的最短版本：

- 路径别名：`@/*` → `src/*`
- 新增组件时，同级放置 `index.tsx`；**只在组件要写自己的样式时才加 `index.scss`**（页面目录例外：
  含 `index.tsx` 必须有 `index.scss`，没有样式就写注释占位）；要写规格时同目录加 `README.md`，
  写法见 `docs/doc-writing.md`
- `src/components/<分类>/<组件>/` 的组件目录与文件名必须是 PascalCase（如 `modals/MarkdownPreviewModal/index.tsx`）；
  分类目录（`modals`、`buttons`、`tables`、`fields`、`panels`、`texts`、`feedback`）用小写，新增分类见 `docs/ui-components.md`
- 页面代码就近放 `src/pages/<Page>/`，按 `components` / `hooks` / `utils` / `types` /
  `constants` 五个维度适度拆分，非公共的不上提；页面内相对导入不得跨出该页面目录，
  跨目录一律用 `@/` 别名
- `src/features` 已废弃：目录出现即判定失败，页面代码请直接写进页面目录
- 新建组件用 `pnpm component:new <路径>`，脚手架默认产出即合规
- `pnpm check:structure` 强制以上结构规则；pre-commit 钩子拦截不合规提交
- 侧边栏导航在 `src/layouts/Sidebar/index.tsx` 的 `navItems` 中登记
