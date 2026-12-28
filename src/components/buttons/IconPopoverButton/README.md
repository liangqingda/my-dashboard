# 带弹层的图标按钮（`IconPopoverButton`）

图标按钮 + 就近弹出的一块面板。**只负责外观、定位与开合**：面板里放什么、什么时候收起、
条件存在哪，都归调用方。

| 项 | 约定 |
| --- | --- |
| 位置 | 默认在图标下方就近弹出：`position="bottom-end"`、`offset={8}`、`withinPortal`；`position` 可覆盖（按钮贴着屏幕下沿时传 `top`，弹层改开在上方） |
| 箭头 | `withArrow` + `arrowPosition="center"`：箭头始终指向触发按钮的中心，与侧栏收起态浮层同一种指法（只贴边不指人的箭头等于没有） |
| 触发点外观 | 弹层打开期间给按钮传 `keepHover`：指针移进弹层后按钮仍保持悬停外观，一眼能看出「这块面板是从这颗按钮出来的」；收起即回常态 |
| 滚动 | 长面板（`maxHeight`）的滚动落在弹层内层，不挂在弹层根节点上——根节点一旦 `overflow` 就会把伸出去的箭头裁掉 |
| 内边距 | 框体自身零 padding：四周留白归内容壳（`FreePanelBody`）/ 分组块 / 条目 / 收尾行（`FreePanelFooter`）各自组件，壳不统一垫一圈 |
| 面板阴影 | 就近面板取全站 `--app-float-shadow-popover` 软影，不走组件库 `shadow` prop 的中性黑淡影；浅色是墨色轻影，暗色换成纯黑加重一档（暗底上墨色影与底色没有明暗差）。外壳底色、描边仍由组件库弹窗外壳给 |
| 按钮本体 | 走 `FreeIconAction`（`variant="subtle"` 由它给；尺寸档与语气默认 `sm` / `normal`，`active` 时传 `tone="accent"`），本目录**不再定义任何按钮样式**（连 `flex: 0 0 auto` 也在它里面）；图标尺寸由调用方给 |
| 为什么用 `tooltip="none"` | 提示文案要拼「（已生效）」与「（键位）」，所以 tip 挂在这一层；按钮只出本体，才塞得进 `Popover.Target`（要单个能接 `ref` 的元素） |
| props | `icon`（图标节点）、`label`（`aria-label` 与默认 tooltip 文案）、`size`（触发按钮的尺寸档，默认 `sm`；全局顶栏这类与页面图标按钮不同档的位置传数字）、`tone`（触发按钮的语气，默认 `normal`；`active` 时固定 `accent`）、`hint`（覆盖 tooltip，需要写进当前状态时传）、`active`（生效时常态用主色，且没传 `hint` 时 tooltip 追加「（已生效）」）、`shortcut`（触发该按钮的快捷键，tooltip 末尾追加「（键位）」；没有快捷键就不传）、`disabled`（禁用触发按钮）、`opened` / `onChange`、`width`（默认 272）、`offset`（弹层与按钮间距 px，默认 8）、`position`（弹层相对按钮的位置，默认 `bottom-end`）、`maxHeight`（设了就允许弹层内部纵向滚动，长面板用；弹层走 portal，百分比对到视口而不是弹窗，按弹窗高度封顶时用 dvh / vh 单位）、`tipDark`（可选，tip 固定深底浅字、不随主题反转，媒体画面上的提示用）、`children`（弹层内容） |
| 不负责 | 开合时机（换篇、切视图、关弹窗时收起由调用方管）、Esc 归属、持久化 |

## 字段间距（`constants.ts`）

`PANEL_FIELD_STYLES`（`{ label: { marginBottom: 4 } }`）：弹层面板里「标题 + 控件」的字段间距。
组件库只靠标题行高留白，视觉上会贴着控件，所以统一补 4px。`FreeSelectField` 里的 `Select`、
`FreeSearchInput`（筛选面板里的关键词框）用的都是它——**不要再各自复制一份同值常量**。
它放在这里，是因为它管的是「弹层面板里的字段」，而不是某一个控件。

## 注意

- 弹层内部如果用 `Select`，必须显式 `comboboxProps={{ withinPortal: false }}`：
  下拉再套一层 Portal 会被弹层的「点在外面就收」判成外部点击，一点选项面板就没了。
  这条已经收进 `FreeSelectField`，新写字段先用那个组件。
- 面板里的日历控件（`@mantine/dates` 的 `DatePicker`）是内联渲染、不带自己的弹层，
  同样是为了避开这层嵌套判定。
- 同一屏开多块面板时，互斥（同时只开一块）由调用方维护，本组件不管。
- 面板固定 `hideDetached={false}`：触发按钮是 header 常驻图标，不会脱离视口；组件库默认在「参考元素脱离裁剪容器」时把面板判成 detached 并 `display: none`，弹窗的 `overflow` 裁剪上下文会让它误判，导致点开后面板完全不露。
- 面板过渡时长归零（`transitionProps={{ duration: 0, exitDuration: 0 }}`）：组件库 fade 的进入帧在弹窗宿主内 rAF 链路会卡，面板停在 opacity 0 不露；归零走 Transition 的直接显隐分支，不跑进入/退出帧。
