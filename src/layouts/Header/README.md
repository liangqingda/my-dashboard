# Header（系统顶栏）

顶栏从左到右：品牌、移动端侧栏开关（`Burger`，`sm` 以下才出现），右侧一组全局图标按钮。
主题贴最右；程序坞显隐归它自己的右下角按钮，不在这里。

## 品牌：整页重载的入口

品牌（图标 + 标题）整块是一颗 `UnstyledButton`，点它是**整页重载**（`window.location.reload()`）：
浏览器层面重新拉文档与资源，不保留页面内存状态。悬停只把标题文字转主色、不铺底色，表明这是可点入口；
标题的 `h1` 在外层 `Title` 上，按钮嵌在标题里（`h1` 的内容模型允许 `button`），不为了可点把它降成 `span`。

整页重载只留这一处，不再单占一颗图标按钮——顶栏图标位只放「全站级开关」，重载是品牌的默认语义。

## 品牌块与侧栏顶层图标同档

品牌图标不铺底色块，尺寸跟着侧栏顶层图标走：展开态 15px、收起窄轨 20px，两档常量共用
Sidebar 导出的 `SIDEBAR_ICON_SIZE`；线宽与侧栏顶层一致（1.9）。侧栏收起 / 展开时品牌图标跟着同档切换，
不另写一套尺寸。

## 右侧那组按钮

| 顺序 | 按钮 | 行为 |
| --- | --- | --- |
| 1 | 系统设置 | 打开 `@/layouts/SystemSettings` 的就近弹层（全站外观设置的唯一入口） |
| 2 | 主题切换 | 亮 / 暗主题互换，图标随当前主题换成太阳 / 月亮 |

顺序固定，别把设置塞回主题右边去——「设置 → 主题」是顶栏约定，改顺序要连
`SystemSettings/README.md` 与本节一起改。

## 与页面里的同类按钮怎么区分

页面标题栏（`MenuContentLayout`）也有「刷新当前页面」与全屏按钮、文件页设置面板也有设置按钮。
两处**不许长成同一个样**：同一图标挂两处，点下去改的是整站还是当前页面就分不清。

| 项 | 顶栏 | 页面标题栏 / 页面设置 |
| --- | --- | --- |
| 按钮边长 | 26px（`ACTION_SIZE`） | `FreeIconAction` 的 `sm` 档 |
| 语气 | `soft`（`--app-ink-soft`） | `normal`（常态弱色） |
| 刷新 | 品牌整块可点（`window.location.reload()`） | `IconRefresh`（重取本页数据） |
| 设置图标 | `IconAdjustmentsHorizontal`（整站外观） | `IconSettings`（当前页面的设置面板） |

按钮本体一律走 `FreeIconAction` 加尺寸 / 语气档，不直连 `ActionIcon`；品牌是「整块可点的入口」，
按 `docs/ui-components.md` 的选型走 `UnstyledButton`。

## 入参

| prop | 说明 |
| --- | --- |
| `menuOpened` | 移动端侧栏是否展开（只用于 `Burger` 的 `aria-expanded` / 开合态） |
| `collapsed` | 桌面侧栏是否收起成图标轨：品牌图标在两档尺寸之间跟随切换 |
| `onToggleMenu` | 点 `Burger` 时切换侧栏 |
