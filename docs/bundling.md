# 构建产物、懒加载与版本

站点由 `vite preview` 托管 `dist`（`https://dashboard.com` → `127.0.0.1:4173`）。「改一个页面 →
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

## 产物托管口径（`scripts/vite/assets.ts`）

| 项 | 口径 |
| --- | --- |
| 保留旧产物 | `build.emptyOutDir = false`，构建不再清空 `dist/assets`；清空等于让旧标签页必然 404 |
| 过期清理 | 每次构建结束（`closeBundle`）删掉 mtime 超过 3 天的文件，只碰 `dist/assets` |
| 缺失资源 | `/assets/*` 找不到时回 `404 text/plain`，**不回 `index.html`**——SPA 回落会把 HTML 当模块发出去，报错指向 HTML，根本看不出是产物缺文件 |
| 缓存头 | `/assets/*`（带内容 hash）→ `immutable` 一年；`index.html` / `/version.json` → `no-cache` |

`vite preview` 自带的静态托管对所有文件都写 `no-cache`，所以带 hash 的资源由这个插件直接发，
不交给它。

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