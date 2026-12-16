# 本机能力：谁提供、前端怎么判、构建产物怎么用

这份约定解决一件事：**同一份 dist 既要在本地带接口跑全功能，又要能丢到纯静态托管只读展示**。
构建期开关做不到（`import.meta.env.DEV` 一 build 就恒为 `false`），所以能力改成运行时探测。

## 宿主契约：`GET /api/capabilities`

- 带本机中间件的宿主（dev server、`vite preview`、以后的桌面外壳）必须实现它，回 `{ "local": true }`。
- 纯静态托管没有这个端点，返回 404 或超时即视为「不支持」。
- 只认明确的 `{ local: true }`；其它任何形状都按不支持处理，不做宽松推断。

提供者是 `scripts/vite/capabilities.ts`，dev 与 preview 两套钩子都挂。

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

- `host.mode` 按挂载对象区分：dev server 带文件监听器（`watcher`），preview 没有。
- `host.origin` 取这次请求的 `:authority` / `host` 与 socket 是否加密，不在服务端写死。
- `entry` 的三项由宿主探测：`443` / `80` 用一次本机 TCP 连接判断，证书查 `.certs/`
  下两个文件是否都在（生成方式见 `scripts/install-port-forward.sh`）。
- 探测失败不许编状态：接口报错时前端显示「读不到运行时信息」，不回落成「就绪」。

提供者是 `scripts/vite/runtime.ts`，同样两套钩子都挂；它必须排在 `agentProxy` 之前，
否则 `/api/runtime` 会被转给 agent 拿到 404。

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
- 造错误用 `scripts/server/shared/http-error.ts` 的 `withCode(message, code)`，取码用 `errorCode(error)`；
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

- 中间件逻辑写成接受 `MiddlewareHost`（`ViteDevServer | PreviewServer`）的函数，用
  `bothServers()` 同时挂到 `configureServer` 与 `configurePreviewServer`，不为生产模式抄第二份。
- `/api` 到本机 agent 的转发**只在 preview 侧补**（`scripts/vite/agent-proxy.ts`），dev 继续用
  `server.proxy`；两者不叠加，避免同一请求转两次。
- 转发插件必须排在插件数组最后：前面的 `/api/files`、`/api/english/*`、`/api/db/*`、
  `/api/capabilities`、`/api/runtime`、`/api/build` 先各自应答，剩下的才轮到 agent。
- 写接口的来源校验统一用 `isSameOrigin()`（`scripts/server/shared/middleware-host.ts`）：比 `Origin`
  与请求主机的主机名，不写死协议，并且兼顾 HTTP/2 的 `:authority` 伪头（h2 下没有 `headers.host`）。
  别在各自中间件里另写一份 `http://${headers.host}` 判断——换到 https 后会让所有 POST 静默 403。
- 数据库接口（`scripts/server/databases/`，挂 `/api/db/*`，页面是 `DatabasesPostgres`）直接连本机
  PostgreSQL：默认走 `/tmp` 的 unix socket、当前系统用户，靠本地 trust 认证，不读密码文件；
  需要换实例时用 `DASHBOARD_PG_HOST` / `PORT` / `USER` / `PASSWORD`；`DASHBOARD_PG_DUMP`
  可换 `pg_dump` 路径。读走只读事务；写由 `db-execute.ts` 按档位（`browse` / `edit` / `admin`）
  与 `db-guard.ts` 的语句分类放行，逐条在一条可写事务里跑，不进事务的运维语句单独走
  无事务连接。危险语句要 `confirm` 手打短语（`ECONFIRM`），DDL 前自动 `pg_dump -Fc` 快照，
  每次写记进 `~/.config/my-dashboard/db-log.jsonl`。完整的接口表与分类规则见
  `src/pages/DatabasesPostgres/README.md`。
- preview 进程不热更新插件 / 中间件源码：改 `scripts/vite/` 或 `scripts/server/` 或新增 `/api` 路由后，正在跑的
  preview 仍挂着改前的路由表，要重启宿主进程才生效（launchd 托管：
  `launchctl kickstart -k gui/<uid>/com.mydashboard.preview`，KeepAlive 自动拉起）。
  前端 `dist/` 改动刷新页面即可，与中间件源码改动不是一条重启口径。

## 本机数据写入

- 编辑与删除使用打开操作时的稳定标识。列表刷新后不得按原下标重新定位。
- 摘要、截断值和格式化文本仅供展示。整篇覆盖前在写入锁内核对原文版本，冲突时保留草稿。见 [英语笔记](local-english.md)。
- 单行改删在事务内校验定位条件和影响行数，具体约束见 [数据库写路径](../src/pages/DatabasesPostgres/README.md)。
- 文件移动和改名必须由文件系统操作保证不覆盖已有目标。见 [本机文件](local-files.md)。
- 业务数据落盘、提交和推送分别报告结果。提交或推送失败时提示已完成的操作，避免用户重复写入。
- 修改上述路径时用隔离数据覆盖对应的冲突、失败或回滚场景。

## 用法

```bash
pnpm build && pnpm preview   # 生产构建 + 带全套本机接口的预览服务
pnpm dev                     # 开发（有 HMR，内存更高）
```

`preview` 下没有 HMR 与 sourcemap，前端是 production 构建；本机接口、笔记读写、程序坞能力与 dev 一致。
以后套桌面外壳时，外壳只需在启动时托管同一批中间件并实现 `/api/capabilities`，前端不用改。

## 自检

```bash
grep -rn "import.meta.env.DEV" src        # 应当只剩 app-mode 的说明性注释
grep -rn "configureServer(server)" scripts/vite scripts/server   # 应当没有：一律走 bothServers
```
