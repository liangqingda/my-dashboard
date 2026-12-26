# 基础表格（`FreeTable`）

表格区域的唯一入口：`Mantine Table` + 项目外观（边框、表头、吸顶、行 hover、圆角外框与内部滚动）。
**业务表格在它上面加增量**，不自己写 `<table>`、再 import 一份 Mantine `Table`，也不自己包
`ScrollArea` / `overflow` 圆角容器——那样会长出第二套表头、行高与滚动口径。

| 项 | 约定 |
| --- | --- |
| 区域 | 默认自带圆角外框（`--mantine-radius-md`）+ 内部 `ScrollArea`：滚动条 6px，页面只负责把组件放进一个能撑满高度的容器（flex 列 / `flex: 1` 的父级）；要重置滚动位置时传 `viewportRef` |
| 右缘对齐 | 外框用负右边距吃掉滚动条窄轨（`--app-scroll-rail`，菜单页里等于 `--page-pad-x`），滚动条浮在页面右内边距上、贴着窗口右缘，表格右缘与标题栏右侧按钮落在同一条竖线上。**不传 `offsetScrollbars`**：那一档让位按 `scrollbarSize` 写死且压过 `styles.viewport`，会把内容推回 16px 外（见 `docs/pages.md`「MenuContentLayout 负责什么」） |
| 嵌入 | `embedded`：编辑器 / 详情正文里的表格用，不套外框与内部滚动，表头、行、表头下沿仍与独立表格同一套；固定列不参与（没有自己的横向滚动）。单元格两行口径不变，编辑器输入网格另传 `editable` |
| 固定列 | 独立档默认首列左吸、操作列右吸：左右滚动时钉在原地位，滑过去的内容从它底下走；右吸按 `ActionTh` / `ActionTd` 认列，末列若不是操作列就不吸。跨列铺满的行（空态、分组段头，带 `colspan`）不吸。固定格底色继承行底（`background: inherit`），行 hover / 行状态换的是 `tr` 的背景，固定格跟着一起换，业务不用各自补底色。铺这道静态行底时别压掉库的 `highlightOnHover` 高亮：静态底特异性更高会把 `:hover` 盖回底色，交互态借 `[data-hover]` 标记用更高权重让出来（判据见 `best-ui-interactions`「样式作用域与覆盖优先级」） |
| 固定列压边影 | 横滚到中间时固定格外沿压一道影（首列朝右、操作列朝左，形状同 antd 固定列阴影）：组件按视口 `scrollLeft` / `scrollWidth` 把状态写到外框的 `data-ping-left` / `data-ping-right`，滚到两端或一屏装得下时都不出，列数 / 容器宽度变化由 `ResizeObserver` 重算；颜色走 `--app-table-pin-shadow`（浅色墨色淡影、暗色纯黑）。伪元素只描影不铺底，行 hover 照旧 |
| 外观 | 列间无竖线，单元格只有下边线；表头小字号 + 字段色（`--app-ink-soft`）+ 略重于数据行的下边线（`--app-table-head-line`，不取 chrome 描线那一档），上方留 10px 内边距；表头上沿两角同取 `--mantine-radius-md`（外框未裁时由它自己圆） |
| 吸顶 | 默认开（`stickyHeader`）：表头用 `--app-table-head-bg` 盖住滚上去的行，`z-index: 1`；吸顶基准是组件内部那个滚动视口 |
| 网站背景 | 设了背景时表头换成顶栏同一道 22% chrome 浅着色，并在本行 `backdrop-filter` 虚化（`--app-table-head-backdrop`）：不这么换的话表头会继续叠 72% 的画布雾面，比透明数据行多一层、看着像另贴的一条实色。令牌挂在根节点 `[data-wallpaper]` 上，弹窗 portal 里的嵌入表格同样生效 |
| 行 hover | 默认开，色值 `--app-surface-hover`；不可点的表格由调用方传 `highlightOnHover={false}` 关掉 |
| 数字列 | 金额 / 计数这类要等宽对齐的列传 `tabularNums`，不要自己在 th 上写字族 |
| 密排 | `compact`：编辑器网格用，只收紧内边距（2px 6px）并把垂直对齐改成居中，字号由所属编辑器自己定；外框 / 滚动另看 `embedded` |
| 分段组件 | `FreeTable.Thead / Tbody / Tr / Th / Td / Tfoot / Caption` 从本组件取，业务别 import Mantine 的那几个 |
| 首屏骨架 | 第一趟取数还没回来时，在表体位置放 `FreeTable.SkeletonRows`（`columns` 给当前列数、默认 6 行，每格两根等宽骨架条、第二根短一截，高度对齐两行数据行，列宽沿用表头）：表头照常显示，读完整块换成真实行，别先用 `FreeEmpty` / 文字顶一下 |
| 再次取数 | 已有行、又在重新读取时传 `loading`：表格上盖一层 `LoadingMask`（毛玻璃遮罩 + 居中转圈），旧行留在下面；首屏还没有行时不要传它，走上面的骨架 |
| 分组体 | 分组表格**一段一个 `FreeTable.GroupBody`**（它就是一个 `tbody`），段头行（`GroupHeader`）放组体第一行：悬浮段内任意一行，段头标题与箭头一起变主色，口径与网格 / 服务列表的整段 hover 一致。段头行 hover 底色与数据行同档（`--app-surface-hover`），不另铺一档；「这一组」只靠悬停时段头字色变主色表达。折叠时组体里只剩段头行，不硬做高度动画；非分组、空态这类平铺行仍用 `Tbody` |
| 段头吸顶 | `stickyGroups`：分组表传 `true` 后，每个组体的段头滚动时停在表头下沿；**多级分组逐层往下叠**——业务侧按层级在段头单元格上给 `--free-table-group-shift`（层级 × 一行段头高，行高由组件量到 `--free-table-group-height`），二级段头就停在一级段头下沿，一级段头始终留在表头下方。表头高度由组件量到 `--free-table-head-height`（表头字号 / 缩放 / 行高变了跟着更新，滚动时顺带校正一次）。表头下沿由外框补一道分割线（上 1px 边线色、下 1px 表头底色），因为段头会盖掉表头自己的下边线、而那条边线是半透明的，滚过的行文字会从亚像素缝里透出来；段头之间与段头底部的线仍用内阴影画，因为 `border-collapse: collapse` 下吸顶单元格的边框不跟着走。不传则段头随内容一起滚走 |
| 操作列 | 操作列统一走 `FreeTable.ActionTh`（表头居中）/ `FreeTable.ActionTd`（单元格居中）/ `FreeTable.ActionGroup`（按钮组 6px 横排居中、不换行，不带底片背景与描边）；按钮仍是 `FreeIconAction` / `CopyIconButton`，列宽由业务按颗数预留。**表头标题一律写「操作」**，不按列里那颗按钮的具体动作命名（不写「复制」「终止」「删除」「语句」），具体动作交给按钮自己的 `label` / tooltip。业务不要再自己写 `text-align: center` 或组内 `gap` |
| 文本列 | **表头标题（th）一律单行、不换行**，含 `embedded`：窄列（操作列 / 计数列）标题也不许折成两行，列宽按标题与按钮预留。数据单元格**最多两行**：`Td` 内层包一层 `.cell`，两行以内自然排版、第三行起由 `line-clamp` 收掉；长文案由 `FreeTruncatedText` 尾部省略（`ellipsis="end"`，表格列宽会随窗口变，不用 middle）并传 `lines={2}`，被截断时 hover / 键盘聚焦弹全量 tip。`embedded` 的详情表同样两行；编辑器输入网格传 `editable`，单元格不包 `.cell`、输入框原样排版。业务不手写 `nowrap` + 省略号 + `Tooltip`，也不把长描述折进标题单元格当副行。跨列铺满的行（空态、分组段头）不包 `.cell`，段头的 `td > button` 才认得到 |
| 空值占位 | 单元格内容缺失统一显示全站占位符 `EMPTY_CELL`（`@/utils/empty-cell`，弱色 `--app-ink-faint`）。`Td` 结构层兜底直出的 `null` / `undefined` / 空串 / 纯空白 / 空数组；children 是组件节点（如 `FreeTruncatedText` 文本为空）时判不到，由业务在取值处兜底。操作列（`ActionTd`）、跨列铺满行与编辑器网格不兜底 |
| 列宽 | 表格是 `table-layout: fixed`：列宽由第一行（或 `colgroup` 的 `col`）声明的 `width` 决定，没写宽度的列平分剩余空间，单列 `min-width` 不生效。业务按 `docs/ui-components.md`「表格列宽口径」给增量：固定列宽按真实内容定 `rem`（短值列窄、长度固定的列整条装下）、正文列只让一列吃剩余宽度，且该留空列排在定宽列之后、操作列之前的末位，首列主标识保留首列；列由数据决定的动态列（数据库数据浏览 / SQL 结果）按采样内容算 `calc(Nch + 内边距)` 写在 `colgroup` 上，吸收列位置跟随字段顺序、不重排，见同文件「动态列的表格按采样内容算宽」 |
| 透传 | 其余 props 全部透传给 Mantine `Table`，所以 `withColumnBorders`、`stickyHeader` 等按需覆盖；`viewportRef` 转发给内部 `ScrollArea` |

## 不归它管

- 分页、排序、虚拟滚动、选中状态（那是业务表格的事，见 `NotesTable`）；
- 页面级容器：外框不铺底色，卡片 / 浅底仍由页面决定；
- 单元格内容样式（业务在自己的 `index.scss` 里加增量）；列宽口径见 `docs/ui-components.md`「表格列宽口径」；
- 操作列的图标按钮：按钮本体用 `FreeIconAction` / `CopyIconButton`，对齐与组内间距走 `ActionTh` / `ActionTd` / `ActionGroup`，不要给按钮加 margin。

## 注意

- 不要在业务里给 `td` 再写 `border-bottom`：行分隔线是这张表的口径，写第二份就会出现「有的表格有线、有的没有」。
- 单元格默认 `vertical-align: middle`：列表行的行高常被图标按钮 / 徽标撑起来，贴顶会让文字偏上、行底留白；只有真正多行、需要贴顶的单元格，才在业务样式里局部覆盖 `top`，别在业务里重复写 `middle`。
- 空态与加载态互斥：`rows` 为空时先判 `loading`（走 `SkeletonRows`），拿到结果再出 `FreeEmpty`；加载中不出「还没有…」。
