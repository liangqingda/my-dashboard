# 构建产物、懒加载与版本

站点由独立 Express 服务托管 `dist`（`https://dashboard.com` → `127.0.0.1:4173`）。「改一个页面 →
`pnpm build` → 打开页面」这条链路上有两个时刻会出问题：构建换掉了文件名，而页面还是旧的。
本文件只讲这两个时刻的契约；命令与自检流程见 `docs/self-check.md`。

## 为什么旧标签页会白屏

- 构建按内容重算文件名，`index.html` 换一批新名单，旧文件在 `dist/assets` 里消失；
- 已经打开的标签页手里还是旧名单，切页 / 开程序坞窗口时请求的 chunk 已经不在了；
- `React.lazy` 的 promise reject，没有错误边界时 React 卸载整棵树——白屏，连顶栏都没了。

## 三层兜底

| 层 | 落点 | 行为 |
| --- | --- | --- |
| chunk 取不到 | `@/utils/chunk-load` 的 `loadChunk` | 认出「模块加载失败」就整页重载一次拿新名单；同一版只刷一次，第二次失败原样抛出 |
| 渲染出错 | `src/components/feedback/AppErrorBoundary` | 只换内容区，外壳与侧栏还在；`BasicLayout` 用 `key={pathname}` 挂它，换页即复位 |
| 有新版本 | `src/components/feedback/BuildUpdateNotice` | 页面重新可见 / 窗口聚焦时比一次 `/version.json`，不一致弹常驻提示，**不自动刷新** |

两条硬口径：

- **后台预取一律 `{ reloadOnFailure: false }`**（`prefetchDockWindows` 已这么做）：没人等着这份
  代码时，悄悄失败比把用户正在看的页面刷掉强得多。
- **只认加载失败文案**：语法错、被引入模块自身的运行时报错也会从 `import` 传出来，那些重载多少遍
  都一样，必须原样交给兜底层，不能当成「产物过期」处理。

## 产物托管口径（`server/shared/assets.ts`）

| 项 | 口径 |
| --- | --- |
| 保留旧产物 | `build.emptyOutDir = false`，构建不再清空 `dist/assets`；清空等于让旧标签页必然 404 |
| 过期清理 | 每次构建结束（`closeBundle`）删掉 mtime 超过 3 天的文件，只碰 `dist/assets` |
| 缺失资源 | `/assets/*` 找不到时回 `404 text/plain`，**不回 `index.html`**——SPA 回落会把 HTML 当模块发出去，报错指向 HTML，根本看不出是产物缺文件 |
| 缓存头 | `/assets/*`（带内容 hash）→ `immutable` 一年；`index.html` / `/version.json` → `no-cache` |

Express 使用共享的资源处理逻辑发出带 hash 的文件。Vite 构建插件负责过期清理。

## 第三方库分包（`vite.config.ts` 的 `build.rolldownOptions`）

外壳首屏就用到的那几组库单独成 chunk，入口块里只留 `src/` 的代码：改一行业务代码时
它们的 hash 不动、浏览器继续命中 `immutable` 缓存，只重下入口块与改到的那一页。

| 组名（即 chunk 名） | 收哪些模块 | priority |
| --- | --- | --- |
| `vendor-react` | `react` / `react-dom` / `scheduler` | 100 |
| `vendor-router` | `react-router` | 90 |
| `vendor-mantine` | `@mantine/*` / `@tabler/*`（图标） | 80 |

判据不是「第三方库都要单独打包」，而是**这个库是不是每次安装都逃不掉**：

- **成组**：入口直接依赖、且几乎每个页面都在用的库（上面三组）。只在这一处配，别在页面里
  手工 `import()` 造第二套分包。
- **不成组**：只在某一类懒加载页面里才用到的库（Markdown 解析栈 remark / micromark、视频相关等）。
  它们跟着自己的页面 chunk 走；拆成一个「node_modules 全收」的大 vendor，会把首屏根本用不到的
  代码提到首次加载——那和路由懒加载互相打架。
- **不拆也完全合规**：库很小、或业务代码极少变动时，单入口块更省请求。要动这条配置先看下面的体积对照。

实测（本仓 2026-12 的构建，raw / gzip）：

| 块 | 拆前 | 拆后 |
| --- | --- | --- |
| `index`（应用代码） | 559.58 / 177.47 kB | 134.68 / 45.80 kB |
| `vendor-react` | —（含在 index 里） | 218.76 / 68.26 kB |
| `vendor-mantine` | — | 442.01 / 130.22 kB |
| `vendor-router` | — | 37.78 / 13.59 kB |
| 全部 JS 合计 | 1750.0 / 583.1 kB | 1750.9 / 578.2 kB |

- **总量不变**（gzip 反而少 5 kB），说明没有把模块打成两份；
- **首屏略涨**：`index.html` 的 modulepreload 由「index + http」变成
  「index + 三个 vendor + http」，gzip 约 236 → 260 kB——少数只在某些页面用的 Mantine 组件
  被提到首次加载了；
- **每次改动变便宜**：再改业务代码只重下 `index`（约 46 kB gzip），拆前是 177 kB。
  本机高频部署的收益就在这一条，代价是首访多 ~24 kB gzip。

验收：改一行业务代码后再 `pnpm build`，`index-*.js` 的 hash 变、`vendor-*` 三个 hash 不变，
且 `dist/index.html` 的 preload 里仍只有这几个块（Markdown 解析栈所在的 `content-cache-*`
不应被提前预加载）。

## 版本端点（`scripts/vite/build-version.ts`）

- `define` 注入 `__BUILD_ID__`（dev 固定 `dev`），包里的值就是这一版的身份；
- 构建结束写 `dist/version.json` = `{ buildId }`，preview 当静态文件发；dev 由同名中间件直接回；
- 两个值同源：前端把包里的 `__BUILD_ID__` 与端点比，不同即「页面是旧版本」。

## 验证

1. `pnpm build` → 打开页面 → 改任一页面文件 → 再 `pnpm build`；
2. 在**没刷新**的页面切到刚改过的那页：应直接渲染成功（旧 chunk 还在），Network 里旧 chunk 是
   `200` 而不是 `text/html`；
3. 手动删掉一个在用的 chunk 再切页：应自动重载一次并恢复；同一版再失败才落到兜底页；
4. `curl -I https://dashboard.com/assets/not-exists.js` 应是 `404` + `content-type: text/plain`。