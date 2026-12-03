# Header（系统顶栏）

顶栏从左到右：品牌、移动端侧栏开关（`Burger`，`sm` 以下才出现），右侧一组全局图标按钮。
主题贴最右；程序坞显隐归它自己的右下角按钮，不在这里。

## 右侧那组按钮

| 顺序 | 按钮 | 行为 |
| --- | --- | --- |
| 1 | 刷新浏览器 | 整页重载（`window.location.reload()`）：重新拉文档与资源，不保留页面内存状态 |
| 2 | 系统设置 | 打开 `@/layouts/SystemSettings` 的就近弹层（全站外观设置的唯一入口） |
| 3 | 主题切换 | 亮 / 暗主题互换，图标随当前主题换成太阳 / 月亮 |

顺序固定，别把设置塞回主题左边去——「刷新 → 设置 → 主题」是顶栏约定，改顺序要连
`SystemSettings/README.md` 与本节一起改。

## 与页面里的同类按钮怎么区分

页面标题栏（`MenuContentLayout`）也有「刷新当前页面」与全屏按钮、文件页设置面板也有设置按钮。
两处**不许长成同一个样**：同一图标挂两处，点下去改的是整站还是当前页面就分不清。

| 项 | 顶栏 | 页面标题栏 / 页面设置 |
| --- | --- | --- |
| 按钮边长 | 26px（`ACTION_SIZE`） | `FreeIconAction` 的 `sm` 档 |
| 语气 | `soft`（`--app-ink-soft`） | `normal`（常态弱色） |
| 刷新图标 | `IconReload`（整页重载） | `IconRefresh`（重取本页数据） |
| 设置图标 | `IconAdjustmentsHorizontal`（整站外观） | `IconSettings`（当前页面的设置面板） |

按钮本体一律走 `FreeIconAction` 加尺寸 / 语气档，不直连 `ActionIcon`；`soft` 语气与数字尺寸档都是
共享按钮的正式档位，不登记成例外。

## 入参

| prop | 说明 |
| --- | --- |
| `menuOpened` | 移动端侧栏是否展开（只用于 `Burger` 的 `aria-expanded` / 开合态） |
| `onToggleMenu` | 点 `Burger` 时切换侧栏 |
