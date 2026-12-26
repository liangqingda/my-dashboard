# 本机能力：谁提供、前端怎么判、构建产物怎么用

这份约定解决一件事：**同一份 dist 既要在本地带接口跑全功能，又要能丢到纯静态托管只读展示**。
构建期开关做不到（`import.meta.env.DEV` 一 build 就恒为 `false`），所以能力改成运行时探测。

## 宿主契约：`GET /api/capabilities`

- 带本机中间件的宿主（独立 Express 服务、以后的桌面外壳）必须实现它，回
  `{ "local": true, "platform": "<process.platform>" }`：`local` 回答「带不带本机接口」，
  `platform` 回答「跑在哪个系统上」（`darwin` / `win32` / `linux`），前端不各自猜系统。
- 纯静态托管没有这个端点，返回 404 或超时即视为「不支持」。
- 只认明确的 `{ local: true }`；其它任何形状都按不支持处理，不做宽松推断。`platform` 缺席时
  按「不是 macOS」处理——只有本机接口能提供系统信息，拿不到就别假设。
- **按系统收口的入口**：隔空投送（`canAirDrop()` = 本机接口 + `platform === 'darwin'`）在这份探测里
  记下平台，非 macOS 整颗按钮不渲染；宿主页面不自己读 `navigator.platform` 或 user-agent。

提供者是 `server/runtime.ts`。

## 运行时契约：`GET /api/runtime`

能力探测回答「这个宿主带不带本机接口」，运行时接口回答「这个宿主现在是什么状态」，
两者分开：能力只在渲染前问一次，运行时每次进服务页 / 刷新都要重取。

回包（字段含义以 `src/services/types.ts` 的 `RuntimeInfo` 为准）：

```json
{
  "host": { "mode": "preview", "port": 4173, "https": true, "origin": "https://dashboard.com" },
  "entry": { "domain": "dashboard.com", "httpsPort": true, "httpPort": true, "certificate": true }
}
```

- `host.mode` 由服务启动参数决定，开发模式为 dev，生产模式为 preview。
- `host.origin` 取这次请求的 `:authority` / `host` 与 socket 是否加密，不在服务端写死。
- `entry` 的三项由宿主探测：`443` / `80` 用一次本机 TCP 连接判断，证书查 `.certs/`
  下两个文件是否都在（生成方式见 `scripts/install-port-forward.sh`）。
- 探测失败不许编状态：接口报错时前端显示「读不到运行时信息」，不回落成「就绪」。

提供者是 `server/runtime.ts`，在 agent 代理之前注册。

## 构建契约：`POST /api/build`

服务页「页面宿主」行的「构建」按钮调它：跑一次生产构建，产物落回 `dist/`。

- 回包 `{ ok, durationMs, message }`；失败回 500，`message` 是一条可读原因（优先取带
  `error` / 错误 的行），成功时为空串。
- 构建用**当前 Node** 执行 `node_modules/vite/bin/vite.js build`，不 spawn `pnpm`：launchd 起的
  preview 进程 PATH 很干净，按命令名找 pnpm 不可靠，当前进程的 node 却是已知的。
- 单飞：模块级标志挡住并发，重复请求回 409「正在构建，请稍候」——两个构建同时写 `dist/`
  只会互相覆盖成一个坏产物。
- 只校验同源（`isSameOrigin()`），不要 agent 令牌：这条接口不归 agent，agent 离线也能构建。
- 构建只换 `dist/`，宿主进程与插件不动，刷新页面即生效；不需要也不应该重启 preview。
- 超时 180 秒（`BUILD_TIMEOUT_MS`）先发 `SIGTERM`，5 秒后仍未退出则发 `SIGKILL`，
  子进程关闭后返回超时失败；输出只留尾部 4KB。

## 失败回包：`{ message, code? }`

本机接口的失败一律回 JSON 对象：`message` 是能直接给用户看的一句人话，`code` 是机器可分辨的
错误码（有就带，没有就省掉）。前端统一由 `@/utils/http` 的 `HttpError` 接住，`status` 与 `code`
一起带出来，调用方按需分支（例如 agent 的 `INVALID_TOKEN` 触发一次重连重试）。

- 读盘 / 调系统失败的错误码沿用系统语义：`ENOENT`（不存在）、`EACCES` / `EPERM`（没权限）、
  `EEXIST`（重名）、`EINVAL`（请求不合法）、`EFBIG`（太大）、`EIO`（其它）。
- 自造的业务码只有契约类：`CONTRACT_MISMATCH`（记录仓库 `contract.json` 与代码对不上）。
- 造错误用 `server/shared/http-error.ts` 的 `withCode(message, code)`，取码用 `errorCode(error)`；
  不要在各自模块再抄一份。路由壳用 `files.ts` 的 `sendErrorResponse(res, error, 兜底文案)` 统一收口，
  它会按 `statusForReadError` 归类状态码并把 `code` 写进回包。

## 前端判定

- 唯一入口是 `@/utils/app-mode` 的 `isLocalCapable()`；入口在渲染前调用一次
  `detectLocalCapability()`，把结果写进模块状态。渲染前探测是为了避免先画一帧「不支持」再跳变。
- 取数前用 `ensureLocalCapable()` 先确认：启动探测赶在宿主就绪前超时判成 false 时，重试 / 刷新
  路径补探一次，探到 `local: true` 即解锁；不重探就会让旧标签一直锁死在只读态。已判定支持时它
  直接返回，不发请求。
- **模块顶层常量不能直接调 `isLocalCapable()`**：模块加载早于入口探测，那一刻永远是 `false`。
  请求口径统一走 `@/utils/http`（内部合并 `localRequestInit()`），端点地址写成函数
  （如 `notesEndpoint()`），在调用时求值。
- 新增一个依赖本机接口的能力时：先判 `isLocalCapable()`，不可用时抛一条**说明当前宿主没有该接口**
  的人话错误，页面据此显示只读态；不要静默返回空数据。

## 服务端挂载

- `server/app.ts` 按业务注册 Express Router，`server/index.ts` 创建 HTTP 或 HTTPS 服务。
- 开发时 Vite 仅将 `/api` 代理到 `127.0.0.1:4174`，保留原始 Host。生产服务在 4173 托管 `dist/` 与 API。
- `server/shared/agent-proxy.ts` 最后接管剩余的 `/api` 请求并转发给 8787 的 agent。
- 静态资源 `/assets/` 使用一年不可变缓存，缺失回 404。其它构建文件使用重新验证缓存。
- 构建快照仍由 Vite 的 build 插件生成，供静态托管按需读取。
- 写接口的来源校验统一用 `isSameOrigin()`（`server/shared/middleware-host.ts`）：比 `Origin` 的协议、主机与端口和请求实际连接，兼顾 HTTP/2 的 `:authority` 伪头。
  别在各自中间件里另写一份 `http://${headers.host}` 判断——换到 https 后会让所有 POST 静默 403。
- 数据库接口（`server/databases/`，挂 `/api/db/*`，页面是 `DatabasesPostgres`）直接连本机
  PostgreSQL：默认走 `/tmp` 的 unix socket、当前系统用户，靠本地 trust 认证，不读密码文件；
  需要换实例时用 `DASHBOARD_PG_HOST` / `PORT` / `USER` / `PASSWORD`；`DASHBOARD_PG_DUMP`
  可换 `pg_dump` 路径。读走只读事务；写由 `db-execute.ts` 按档位（`browse` / `edit` / `admin`）
  与 `db-guard.ts` 的语句分类放行，逐条在一条可写事务里跑，不进事务的运维语句单独走
  无事务连接。危险语句要 `confirm` 手打短语（`ECONFIRM`），DDL 前自动 `pg_dump -Fc` 快照，
  每次写记进 `~/.config/my-dashboard/db-log.jsonl`。完整的接口表与分类规则见
  `src/pages/DatabasesPostgres/README.md`。
- 修改生产服务端源码后需重启 `com.mydashboard.preview` 的 launchd 进程。前端构建产物更新后刷新即可生效。

## 本机数据写入

- 编辑与删除使用打开操作时的稳定标识。列表刷新后不得按原下标重新定位。
- 摘要、截断值和格式化文本仅供展示。整篇覆盖前在写入锁内核对原文版本，冲突时保留草稿。见 [英语笔记](../src/pages/EnglishReviewNotes/README.md)。
- 单行改删在事务内校验定位条件和影响行数，具体约束见 [数据库写路径](../src/pages/DatabasesPostgres/README.md)。
- 文件移动和改名必须由文件系统操作保证不覆盖已有目标。见 [本机文件](../src/pages/Files/README.md)。
- 业务数据落盘、提交和推送分别报告结果。提交或推送失败时提示已完成的操作，避免用户重复写入。
- 修改上述路径时用隔离数据覆盖对应的冲突、失败或回滚场景。

## 用法

```bash
pnpm build && pnpm preview   # Express 托管构建产物与 API
pnpm dev                     # 同时启动 Vite 和独立 API
pnpm server:dev              # 单独启动开发 API（4174）
pnpm server                  # 独立生产服务（4173）
```

生产服务不需要 Vite 运行时。静态托管仍可使用同一份 dist 的只读数据。
