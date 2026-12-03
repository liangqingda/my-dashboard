# 弹层面板分组（`FreePanelGroup`）

弹层设置面板里的一组同类设置：**凹槽底圆角块 + 一圈细描边 + 组标题 + 组内容**。
设置项一多就按主题分块，块与块之间靠底色台阶加 `--app-panel-group-line` 细描边共同区分——同一个弹层里所有分组长得一样。

| 项 | 约定 |
| --- | --- |
| 结构 | `<section>` 一块：`padding: 10px 12px`、圆角 10、`1px solid var(--app-panel-group-line)` 描边、底色 `var(--app-panel-group-bg)`，块内标题 + 内容上下排 |
| 悬停态 | 指针进到这一块、或键盘焦点落进组内字段（`:focus-within`）时，描线只在基线与 `--app-line-strong` 之间取三分之一（`color-mix` 65% / 35%），内侧再叠一圈更淡的 `1px` 内描边（`opacity: 0.3`）；边框色与内圈透明度各 120ms 过渡。底色不动，也不加外阴影、不改光标、不动内边距——分组块不可点，不能做得像按钮 |
| 控件中性面 | 组内开关 / 滑块 / 分段控件的未选中段底色取 `--app-panel-control-bg`，分段控件选中块取 `--app-panel-control-fill`，文字走站点 ink 阶；替换组件库默认的蓝灰 / dark 阶，避免暗色下控件凹槽、选中块与外壳挤在同一档亮度（变量覆写规则在 `src/styles/global.scss` 的 `.app-panel-group` 作用域内） |
| 内描边补强 | 分组块在面板里常落在分数像素位置，1px 只换颜色的描线会被抗锯齿摊薄；加厚只走内描边（`::after` + `inset: 0`），不动 `border-width`，不挤内边距、不触发重排。内圈只给很淡的半透明，不合成实色 2px |
| `layout` | `'fields'`（默认）：内容横向排、放不下自动换行（间距 `10px 12px`），配 `FreePanelField` 使用；`'stack'`：内容竖向排（间距 6px），给快捷键清单这类非字段内容 |
| props | `title`、`children`、`layout` |
| 不负责 | 组内放什么字段、文案、顺序 |

`prefers-reduced-motion: reduce` 时去掉过渡，描线与内圈仍照换。

## 它锁住什么

「弹层设置分组」全站只有一种形态：底色、圆角、内边距、组标题的字号与字重、组内间距、悬停 / 焦点的变化幅度。
业务侧只写标题与内容，不另写 `section` + 自定义底色（`Files` 设置面板与视频设置面板都用它），也不在组上另加自己的 hover。
