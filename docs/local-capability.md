# 本机能力：谁提供、前端怎么判、构建产物怎么用

这份约定解决一件事：**同一份 dist 既要在本地带接口跑全功能，又要能丢到纯静态托管只读展示**。
构建期开关做不到（`import.meta.env.DEV` 一 build 就恒为 `false`），所以能力改成运行时探测。

## 宿主契约：`GET /api/capabilities`

- 带本机中间件的宿主（dev server、`vite preview`、以后的桌面外壳）必须实现它，回 `{ "local": true }`。
- 纯静态托管没有这个端点，返回 404 或超时即视为「不支持」。
- 只认明确的 `{ local: true }`；其它任何形状都按不支持处理，不做宽松推断。

提供者是 `scripts/vite/capabilities.ts`，dev 与 preview 两套钩子都挂。

## 前端判定

- 唯一入口是 `@/utils/app-mode` 的 `isLocalCapable()`；入口在渲染前调用一次
  `detectLocalCapability()`，把结果写进模块状态。渲染前探测是为了避免先画一帧「不支持」再跳变。
- **模块顶层常量不能直接调 `isLocalCapable()`**：模块加载早于入口探测，那一刻永远是 `false`。
  请求口径统一用 `localRequestInit()`，端点地址写成函数（如 `notesEndpoint()`），在调用时求值。
- 新增一个依赖本机接口的能力时：先判 `isLocalCapable()`，不可用时抛一条**说明当前宿主没有该接口**
  的人话错误，页面据此显示只读态；不要静默返回空数据。

## 服务端挂载

- 中间件逻辑写成接受 `MiddlewareHost`（`ViteDevServer | PreviewServer`）的函数，用
  `bothServers()` 同时挂到 `configureServer` 与 `configurePreviewServer`，不为生产模式抄第二份。
- `/api` 到本机 agent 的转发**只在 preview 侧补**（`scripts/vite/agent-proxy.ts`），dev 继续用
  `server.proxy`；两者不叠加，避免同一请求转两次。
- 转发插件必须排在插件数组最后：前面的 `/api/files`、`/api/english/*`、`/api/capabilities`
  先各自应答，剩下的才轮到 agent。
- 写接口的来源校验统一用 `isSameOrigin()`（`scripts/vite/middleware-host.ts`）：比 `Origin`
  与请求主机的主机名，不写死协议，并且兼顾 HTTP/2 的 `:authority` 伪头（h2 下没有 `headers.host`）。
  别在各自中间件里另写一份 `http://${headers.host}` 判断——换到 https 后会让所有 POST 静默 403。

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
grep -rn "configureServer(server)" scripts/vite   # 应当没有：一律走 bothServers
```