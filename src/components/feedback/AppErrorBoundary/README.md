# 渲染兜底（`AppErrorBoundary`）

出错时**只换掉出错的那一块**，不让 React 把整棵子树卸载成白屏。

| 项 | 约定 |
| --- | --- |
| 锁什么 | 兜底页的版式：居中一列（图标 / 标题 / 说明 / 刷新按钮 / 原始报错），报错等宽可复制、超长在框内滚动 |
| 挂在哪 | 两处：`src/main.tsx` 包住 `ServicesProvider` + `App`（工作台起不来时）；`src/layouts/BasicLayout` 包住内容区（页面崩了，顶栏 / 侧栏 / 程序坞还在） |
| 为什么不在 `App.tsx` 逐路由包 | 逐路由包要改 `<Route element>` 的形状，`scripts/check-structure.mjs` 靠 `<Route element={<X />}>` 解析菜单页；且新加页面容易漏包。外壳那层包一次覆盖所有页面 |
| 复位 | `BasicLayout` 用 `key={pathname}` 挂它：换路由即重挂，错误状态自动清掉，不必再点一次刷新 |
| 不负责 | 数据加载失败（那种在页面里给错误态 / 重试），也不吞错误——只展示，不改业务分支 |

## 和懒加载的关系

页面 chunk 取不到时 `React.lazy` 会 reject，`Suspense` 不接错误，最终落到这里。
所以它必须在 `Suspense` **外面**：包在里侧的话，错误发生时连占位都一起被卸载。

`@/utils/chunk-load` 会先尝试整页重载一次（拿新一版的 chunk 名单）；重载也救不回来
（同一版第二次失败）才把错误抛到这里，避免「坏产物 → 无限刷新」。