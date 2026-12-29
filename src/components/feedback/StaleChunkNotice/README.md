# 产物过期提示（`StaleChunkNotice`）

懒加载的 chunk 已经不在磁盘上时（构建换了一版、旧产物已删），铺满整屏的一行提示：
「页面资源已更新，正在自动刷新…」，1 秒后整页重载拿新名单。

| 项 | 约定 |
| --- | --- |
| 谁翻起 | 只有 `@/utils/chunk-load` 的 `loadChunk`：认出「模块加载失败」、且这一版还没重载过时，先把状态翻起来 |
| 延后重载 | 提示与重载之间的 1 秒是 `STALE_CHUNK_RELOAD_DELAY_MS`，让提示先落到屏幕上；直接 reload 只会看到页面闪一下 |
| 位置与层级 | `position: fixed` 铺满视口、不透明 `--app-bg` 底：失败的可能正是用户看着的弹窗 / 坞窗，提示不能被任何层压住 |
| 不做什么 | 不做第二次重试、不提供按钮：同一版第二次失败由 `AppErrorBoundary` 出兜底页（那里有刷新按钮） |
| 不负责 | 「有新版本可以刷新」的提醒走 `BuildUpdateNotice`（页面还能用、刷不刷由用户决定），两者不合并 |

状态是一个模块级布尔值 + 订阅集合（`subscribeStaleChunk` / `isStaleChunkPending`），
组件用 `useSyncExternalStore` 读；整页重载后整棵树重来，状态随页面一起归零。
