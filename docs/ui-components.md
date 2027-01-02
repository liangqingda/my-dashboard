# UI 组件：先用组件库，再 FreeXxx，最后业务组件

**能用组件库（Mantine）的都一律用组件库，不自己手写一套。** 原生标签只在组件库没有对应能力、
或只是纯语义容器（`<section>`、`<li>`）时出现，每一处都要能当场说出理由。

通用分层判据（组件库优先、唯一入口壳、业务不越层、同一交互只落一处、不造薄壳）见
`best-react-code` 的《UI 分层与唯一入口》。本文件只保留本项目的 Mantine 选型、`FreeXxx` 命名、
分类目录与 `check-structure` 检查。

## 场景 → 用哪个

新写任何 UI 先在这张表里找，找不到再看下面三层判据；**表里有的一律不许手写原生标签**。

| 场景 | 用什么 |
| --- | --- |
| 普通按钮（主次操作 / 提交） | `Button`（`variant` 区分主次，不自己写配色） |
| 纯图标按钮 | `FreeIconAction`（尺寸档 / 语气 / tooltip 都在它里面，别直连 `ActionIcon` + `Tooltip`，也别用 `UnstyledButton` 当图标位） |
| 操作组间竖线 | `GroupDivider`（标题栏 / 弹窗 header 一排图标里分两组的短线，几何与颜色全站一份；压在媒体画面上传 `isOnMedia`） |
| 把本地文件递进系统隔空投送 | `AirDropButton`（自己判「出不出这颗」：宿主带本机接口且 `platform === 'darwin'` 才渲染，非 macOS 整颗不画；别在页面里各写一份系统判断，也别自己拼 `NSSharingService` 之外的替代路径——浏览器没有这个 API） |
| 预览弹窗 header 里投当前这一条 | `PreviewAirDrop`（`AirDropButton` 的预览档：15px、`tipDark`、标签写「隔空投送 <文件名>」，落位交 `headerFixedTail` 与全屏 / 收架同一组；图片 / 视频 / Markdown 三扇共用，弹窗只判「这一条有没有本地文件」） |
| 图标按钮 + 就近弹层 | `IconPopoverButton`（按钮本体是 `FreeIconAction`，别自己拼 `Popover` + `ActionIcon`；弹层开着时触发点保持悬停外观、箭头指向触发点，长面板的滚动在内层，别把 `overflow` 挂到弹层根节点上把箭头裁掉） |
| 页面列表筛选入口（状态 / 分类 / 关键词收进筛选图标弹层） | `FilterButton`（`IconPopoverButton` 套筛选图标；弹层内容由页面给，归属与面板骨架见 `docs/pages.md` 的筛选入口条目） |
| 长得像文字、或整行 / 整块可点的入口 | `UnstyledButton` |
| 表格 | `FreeTable`（业务再包一层，见下文；列内文案最多两行 + hover tip，见「表格文本列口径」；首列左吸、末列右吸，见「表格固定列口径」） |
| 表格里可点切换排序的列标题 | `SortableTh`（给整个表头单元格：标题按钮 + 排序图标 + `aria-sort`；排序状态与「点同列反转、换列取自然默认」归 `@/hooks/useTableSort`，别自己拼 `Th` + 图标按钮，也别各自推 `aria-sort`） |
| 列表 / 表格 / 网格的分组段头 | `GroupHeader`（段名 + 可选条数；折叠箭头与整行可点在它里面。收起集合用 `@/hooks/useGroupCollapse`，网格这类有段体的视图再套 `GroupSections`（内部走 `useGroupBodyAnimation` 做高度过渡）；段 / 行的容器与底色归调用方） |
| 阅读类弹窗（文档预览 / 条目详情） | `FreeModal`（业务弹窗基于它封装，见下文） |
| 普通弹窗（说明 / 短表单 / 快捷命令这类内容量确定的小窗） | `FreeModal` 传 `frame="fixed"`（宽度走 `size`、高度随内容、正文自己滚） |
| 二次确认（删除 / 覆盖等不可逆操作） | `ConfirmModal`（基于 `FreeModal` 的通用业务组件：说明块 + 可选额外内容 + 取消 / 确认） |
| 任何 Markdown / 文档预览 | `MarkdownPreviewModal`（`FreeModal` + `FreeMarkdown`，不自己接渲染器；行为见 `src/components/modals/MarkdownPreviewModal/README.md`） |
| Markdown 渲染（不要弹窗外壳） | `FreeMarkdown`（全站唯一的渲染栈：`react-markdown` + gfm + raw；只管把文本渲染成节点，排版、目录、筛选归调用方） |
| 视频播放 | `FreeVideo`（全站唯一的播放器，不自己拼 `<video>` 控制栏；行为见 `src/components/file-preview/FreeVideo/README.md`） |
| 图片展示 / 缩放 | `FreeImage`（全站唯一的图片舞台：整图装下 + 加载 / 失败态 + 捏合缩放与平移；行为见 `src/components/file-preview/FreeImage/README.md`） |
| 图片框选（裁剪选框、标记选区） | `FreeImageSelection`（全站唯一的图片选框：叠在画面上，拖框平移 + 8 手柄改尺寸，只回传比例矩形，不裁剪 / 不写盘；盒子由 `FreeImage` 的 `overlay` 给；行为见 `src/components/file-preview/FreeImageSelection/README.md`） |
| 视频预览 | `VideoPreviewModal`（`FreeModal` + `FreeVideo`，B 站式控制栏 + 选集弹层；行为见 `src/components/modals/VideoPreviewModal/README.md`） |
| 图片预览 | `ImagePreviewModal`（`FreeModal` + `FreeImage` + `FreeImageSelection` + header 的图片列表弹层；裁剪的会话与写盘仍归弹窗；行为见 `src/components/modals/ImagePreviewModal/README.md`） |
| 单行输入（无搜索语义） | `FreeInput` |
| 搜索框（左搜索图标 + 一键清空） | `FreeSearchInput` |
| 多行输入（普通表单） | `Textarea` |
| 下拉单选 / 多选 | `Select` / `MultiSelect` |
| 勾选 / 单选（一个标记 + 一词标签，或行内裸标记） | `FreeChoice`（复选框与单选框是同一个组件的 `control` 两档：方框尺寸、与文字的 6px 间距、悬停底与可点区全站一份，别自己拼 `Checkbox` / `Radio` + `Tooltip` + classNames；带 `label` 是可点的一项、不给 `label` 是行内指示位；进组只传 `value`，语义归调用方） |
| 多选筛选清单（「全部」行 + 平铺 / 分组三态复选） | `FreeCheckList`（全选 / 半选 / 未选只有这一份；全选即每项勾上，点「全部」在全勾与全取消间切换，见其 README） |
| 弹层内容区到内壁的四周留白 | `FreePanelBody`（内容壳；四向留白永远保留，高度随内容，不按场景开关） |
| Markdown 预览弹窗里的正文筛选（关键词 + 范围、回车导航、重置） | `MarkdownPreviewFilterPanel`（范围档由页面给；英语笔记与公考共用，见其 README） |
| 弹层设置面板里的一组设置（浅底色分组 + 组标题） | `FreePanelGroup`（组内字段配 `FreePanelField`） |
| 笔记页的视图形态设置（网格 / 表格分段，可带一组「分组展示」开关） | `ViewModeFields`（技术笔记、英语笔记、知识库、公考共用；技术方案 / 面试题 / 前沿动态三页不分段、只有形态一行；分组对表格与网格都生效，两类段的先后由页面定（笔记页笔记段在前、文件页文件夹段在前），见其 README） |
| 网格 / 列表的分组段外壳（段头 + 可折叠段体 + 分割线 + 高度过渡） | `GroupSections`（文件页目录网格与笔记页 `CollectionGrid` 共用；段序归调用方，段体排布与收起集合也归调用方，服务页卡片内那几段不用它，见其 README） |
| 分组段体里的瓦片网格限行（固定 4 行 + 渐隐 + 展开条） | `GroupTiles`（文件页目录网格与笔记页 `CollectionGrid` 的段体共用；裁切点取第 4 行底边，按实测行高归并，网格排布仍由调用方的类名给，见其 README） |
| 文件夹 + 条目 + 顶部路径条的网格浏览（像访达一样逐层点进去） | `CollectionGrid`（学习笔记 / 英语笔记 / 知识库 / 公考 / 技术三页的网格形态共用，置物架页没有文件夹层、只借它铺条目瓦片，与文件页网格同一档观感；树由页面自己拼，下钻状态走其 `hooks/useCollectionTrail`；列宽基准由 `tileWidth` 给，条目图源盒由 `entries[].mediaBox` 给，见其 README） |
| 路径条 + 浏览区的外壳（网格凹槽或表格都塞进来） | `CollectionShell`（五张集合页的网格与表格共用这一份，置物架页的网格也套它，路径条固定在上、根配「家」图标，下面那块撑满剩余高度，见其 README） |
| 表格里的「文件夹」一行（图标 + 名称 + N 篇，点开进下一层） | `CollectionFolderRow`（方案 / 学习笔记 / 英语笔记 / 知识库 / 公考的表格形态共用，观感与文件页表格里那几行文件夹同一档，见其 README） |
| 网格里的一格（文件夹 / 文件 / 应用 / 笔记条目） | `GridTile`（16:10 / 方盒 / 随图标 / 不套盒四档图源，名称两行、末行补充信息 + 状态徽标、hover 操作组、拖拽与落点态；文件页三种瓦片与 `CollectionGrid` 共用这一份，见其 README） |
| 瓦片 hover 浮出的那组图标按钮压的底片 | `TileActionBar`（半透明深底 + 描边 + 软影、折行、裸排三档；贴哪一角归调用方，文件页与笔记网格的复制都贴右上，见其 README） |
| 一行可回退的路径（当前目录 / 当前分类） | `PathTrail`（根 + 逐段可点、末段只展示、无路径给占位；文件页目录面包屑、`CollectionGrid` 与 `CollectionShell` 共用，根统一配「家」图标 `IconHome`，见其 README） |
| 弹层设置面板里的字段（标题 + 控件，可带当前值、可整行、可紧凑随内容宽） | `FreePanelField` |
| 弹层面板里的字段（标题 + 下拉） | `FreeSelectField` |
| 弹层面板底部（重置行） | `FreePanelFooter`；上边框常态分隔，内容区可滚动时传 `scrolling` 换成软影，判定走 `useScrollEdge`（见「滚动边界」一节） |
| 日期选择 | `@mantine/dates` 的 `DatePicker`（内联日历）/ `DatePickerInput`（带弹层的日期输入）；全站日历口径（中文、周一为第一天）由 `src/main.tsx` 的 `DatesProvider` 统一给，不要自己拼日历或改用原生 `type="date"` |
| 分段切换（视图模式、日志类别） | `SegmentedControl` |
| 悬停 / 聚焦提示 | `Tooltip`（截断后的完整内容走 `FreeTruncatedText`）；**列表里成百上千个条目不要给每条常驻一个 `Tooltip`**，用 `@/hooks/useHoverIntent` 在被指到时才挂一个（`target` 指向被指的节点，不替换它），`FreeTruncatedText`、`FreeIconAction` 与 `CopyIconButton` 已内置这套做法。全站 `Tooltip` 默认多行、最大宽 `360px`（随视口收窄）；**盒子必须保持 `overflow: visible`**——箭头是半个露在盒子外的绝对定位元素，盒子一换成 `auto` 连箭头一起裁掉（`IconPopoverButton` 的长面板同理，滚动落在内层）。所以高度上限（`--app-tip-max-height`，`min(280px, 42vh)`）与纵向滚动收在内容体 `.app-tip-body` 上：内容会撑出屏幕的 tip（单元格原文、数据库报错）把 label 包一层带上这个类，同时给 `Tooltip` 传 `interactive`、`useHoverIntent` 传 `{ closeDelay: HOVER_LAYER_GRACE_MS }` 并把第三个返回值 `tipHandlers` 铺在内容体上——浮层 `opened` 由我们控制，指针从节点跨到浮层要经过那十几像素空隙，没有宽限就永远指不进去、也就滚不到。内容体还会按 `--app-tip-padding-x` 抹掉盒子的左右内边距再补回来，滚动条因此贴住 tip 右缘，不卡在正文与边缘之间那圈留白里挤字；滚动条本身是 4px 细轨，但必须把该元素的标准属性退回 `scrollbar-width/color: auto` 再写 `::-webkit-scrollbar`——全站的 `thin` 一在线，Chrome 就忽略伪元素那几条，宽度只认 `thin` 而且是不让位的覆盖条（会压在字上）。长文案不要自己再撑宽。外观是**一份玻璃配方**：`.app-tip`（`src/styles/global.scss`）给 68% 墨色底 + 24px 虚化与饱和，色调由 `--tooltip-bg` / `--tooltip-color` 决定，压在媒体画面上的固定深色只换这两个变量（`tipDark`），不要各自再写一套底色。tip 文案要分「动作前缀 + 名字」两截（架条条目 tip、置物架分组路径的「前往：段名」）就用全局 `.app-tip-action`（前缀压一档）/ `.app-tip-name`（名字满色加半档字重），别在各自模块样式里另抄一份 |
| 加载中 | 判据见 [数据加载态](loading-states.md)：表格首屏 `FreeTable.SkeletonRows`、已有内容再取数 `LoadingMask`（表格传 `FreeTable loading`）、整块单实体 `ContentLoader`、条目级就地 `Loader` |
| 「没有数据」空态 | `FreeEmpty`（图标档位 + 主文案 + 可选补充 / 就近操作；表格空行、列表空列、网格空目录共用一套；加载中 / 读取失败不走它） |
| 一次性提示 | `@/utils/notify` 的 `notify`（不直连 `notifications.show`、不自己造 toast）。会自动收起的提示与 red 终态错误点整条即关，hover 给 pointer 与浅底；其余 `autoClose: false` 的常驻提示（等待态 / 带动作按钮）不接这一手，只走关闭按钮 |
| 页面 / 整站崩了的兜底 | `AppErrorBoundary`（内容区一层 + 根一层，只换出错那一块；判据与挂载位置见 `docs/bundling.md`） |
| 「有新版本，刷新后生效」的提示 | `BuildUpdateNotice`（页面重新可见 / 聚焦时比一次版本，不轮询、不自动刷新） |
| 折叠 / 展开 | `Collapse`、`Accordion` |
| 面板右边缘收起 / 展开对切 | `PanelCollapseHandle`（外观 / 键位 / a11y 在组件，收起状态与存储归调用方） |
| 布局排布 | `Stack`、`Group`、`Box`、`AppShell` 等布局组件，不堆自定义 flex 容器 |
| 徽标 / 状态标记 | `Badge`（variant 与语义色板见 [徽标规范](badge.md)；默认圆角 `sm` = 4px、左右内边距 4px，配置在 `main.tsx` 的 theme） |
| 进度 | `Progress`、`RingProgress` |

## 网格浏览：文件夹 + 条目 + 路径条只许一套

**以后凡是「展示本地文件 / 笔记、能按文件夹一层层点进去」的页面，一律用
`components/panels/CollectionGrid`**，不再各页自拼瓦片网格。它给的是与文件页同一档观感：
凹槽浅底、12px 等距留白、16:10 图源盒、文件夹图标 + 两行省略名称、顶部可回退的路径条。

- 页面只给数据：`folders`（键 / 名称 / 子树计数）与 `entries`（键 / 名称 / 单行补充文案 / 状态徽标 `{ label, color }` /
  悬停操作）；树怎么拼、分类怎么排归页面自己的 `utils/grid.ts`，下钻状态用同目录的 `useCollectionTrail`。
- 条目悬停只有两颗（同一份 `NoteRowActions`，与表格行、看板行同一档）：收进 / 取出置物架（`entries[].shelf` 的
  `{ shelved, onToggle }`）与复制（`entries[].copy` 的 `{ label, text }`）。两者都按页面「给不给」出现，
  复制的值与收架的身份都由页面给：笔记页抄相对路径、按标题认篇，英语知识库抄记录 ID、按记录 ID 认条。
  文件夹不给。这一组贴图源右上角，与文件页瓦片同一个角。
- 状态徽标（`entries[].tag`）排在末行 `meta` 之后、中间隔一条短竖线（`TileMetaDivider`，
  与文件页「体积 ｜ 时长」同一根）；外壳统一渲染成 `xs` light `Badge`，页面只给文案与语义色，不在页面里自己拼胶囊。
- 预览翻篇、计数、删除这类「作用域」按 `trail.node.entries` 算，保证和屏幕上看得见的那一份一致。
- 网格里回上一层用 `⌘↑`，和能力一起由 `useCollectionTrail` 的 `canGoUp` / `goToParent` 给，页面挂到
  `MenuContentLayout` 的 `onNavigateParent`；键位监听只在布局里，页面不自己监听 `keydown`。
- 设置面板里的形态切换走 `ViewModeFields`；页面不一定都能切到网格，但能切到的必须是这一档。
- 瓦片外壳只有 `GridTile`、路径条只有 `PathTrail`、hover 操作条的底片只有 `TileActionBar`：
  `CollectionGrid` 与文件页的文件夹 / 文件 / 应用三种瓦片、目录面包屑都是同一份实现。
  改圆角、16:10 图源盒、hover 放大、拖拽 / 落点态只改这两个公共件；底片与折行只改 `TileActionBar`
  （文件页瓦片与笔记网格的悬停操作都贴右上，定位仍由调用方给）。
  页面里只决定「摆什么图源、拼什么文案、给哪些按钮」，别复制 `.tile` / `.media` 样式。
- 要新增瓦片能力（行操作、多选、拖拽、缩略图）：先加在 `GridTile` 或 `CollectionGrid`（及其钩子）上，
  再让各页跟上。
- 文件页（`src/pages/Files`）是这套观感的来源，保留自己的拖拽 / 多选 / 行内图标；
  它的观感改动也先改公共件、再让它跟上，两边不要各漂一档。
- **表格形态与网格看同一层**：同一棵树的当前节点既给网格瓦片，也给表格的文件夹行；分类在表格里是
  `CollectionFolderRow`（图标 + 名称 + 计数，点开进下一层），不是一列文字。路径条与外壳归
  `CollectionShell`，两档切换时位置与留白不变，`⌘↑` 两档都回上一层。
- 结构检查 7.8 兜底：`IconFolderFilled` 只许出现在 `CollectionGrid`、`CollectionFolderRow` 与 `src/pages/Files` 里。

## 分组段头与弹窗

**分组段头只有一颗**：任何视图（表格分组行、网格分组段、列表分段）的段头都从 `GroupHeader` 取，
段名后的条数传 `count`，不收 / 展都靠它自带的箭头与整行点击。收起集合在
`@/hooks/useGroupCollapse`（同一页面多种视图共用同一份；传 `storageKey` 按页存进
localStorage、刷新后保持，再传 `universeKeys` 段键全集则组从页面没了就把它的状态清掉，
不传只在会话内记着；
要「进页面只展开第一段」或「打开一组收起其它组」，把按渲染顺序排好的段键与
`defaultOpen` / `accordion` 传给它，置物架页就是这一档），
有段体的视图（网格、列表面板）再加 `useGroupBodyAnimation` 做高度过渡——表格按组拆
`FreeTable.GroupBody`（一段一个 `tbody`），段内悬浮时段头跟着变主色，但折叠不硬做动画，
整段不渲染。分组模式下被段头说清楚的列（类别 / 分类）整列收起，
不再逐行重复一遍。**分组表格的段头默认吸顶**：业务按「分组是否为真」传 `FreeTable` 的
`stickyGroups`，不必再等用户设置——段头滚到表头下沿就停住，直到下一段接替。`scripts/check-structure.mjs` 扫「逐段铺行却不用 `GroupHeader`」，命中即失败；
例外只有置物架按类别排开的那几段（不画段头、不可折叠），登记在脚本的
`GROUP_SECTION_ALLOW_FILES` 里，理由同上必须是「本来就不是这一类」。

**分组段体固定最多 4 行**：网格类段体（文件页目录网格、笔记页集合网格）一律套 `GroupTiles`——
先摊 4 行，摊不下的下一行由渐隐压住，再给一条「展开（共 N 条）」/「收起」；内容装得下时整块不裁，
**最后一组一律不收**（下面就是页尾，长出来的部分交给凹槽自己滚）。
裁切点按实测行高算、随列数重算，页面不许自己写 `max-height` 或行数限制。
段头那层折叠不归它，仍走 `GroupSections` + `useGroupCollapse`。

**弹窗只有一扇壳**：`Modal` **只允许**出现在 `src/components/modals/FreeModal` 内部，页面 / 业务组件
一律 `@/components/modals/FreeModal`（二次确认再基于它封 `ConfirmModal`），不 import Mantine `Modal`、
也不 import `Modal.Root` 自己拼 header。`scripts/check-structure.mjs` 会扫这一条，命中即 lint 失败。

**弹窗非全屏只有两档尺寸**：默认 `frame="fill"`——页面里打开的弹窗一律是统一之前那套居中几何
（上下各 80px、宽度走 `size`（默认 `min(1200px, 92vw)`）、四边描边与圆角都在）；**只有从置物架
图标打开的那一扇**在架条露着时铺满架条上方那一整块（上沿与左右贴边、下沿让开架条、无描边
圆角），架条收起 / 空着时它退回居中几何，尺寸跟着架条显隐当场变。内容量确定、明显不多的窗
（确认、短表单、快捷命令清单这类）传 `frame="fixed"`（固定宽度、高度随内容、居中）。
业务弹窗不按页面另调留白与宽度档；缺档位先给外壳加，不在业务里抄一份框体。

**叠层只有栈顶那层吃键**：压在别的弹窗上面的窗（确认层、Markdown 双链引用层栈）由外壳的 `topLayer`
声明；按挂载顺序登记，只有栈顶一扇活动，开着期间底下所有 `FreeModal` 的 Esc、空格、整套快捷键与焦点
陷阱一起让位，按一次只关栈顶那层。叠层下方不再各写一遍 `closeOnEscape={!confirming}` 这类口径——新增
一处叠层只要给上层标 `topLayer`，否则漏一处就是「一下关两扇」。引用层（header 带返回、`back`）由
`MarkdownPreviewModal` 自动标 `topLayer`，并只做原地淡入淡出（`fadeOnly`），不从打开点放大。

**勾选 / 单选只有一个形态**：Mantine `Checkbox` / `Radio` 只许在 `FreeChoice` 里直连，别处再 import 一次
就是两套热区与间距。唯一例外是删除确认层（`MarkdownPreviewModal/DeleteConfirm`）：它要用
`Checkbox.Group` 管勾选集合，登记在 `check-structure` 的 `allowFiles` 里；标记本身仍走 `FreeChoice`。

## 遮罩与浮层玻璃

全站只有一套毛玻璃配方，令牌在 `src/styles/global.scss` 的 `--app-glass-*`：

- 遮罩按背后的内容分三档：普通弹窗 `--app-glass-overlay`、列表加载 `--app-glass-overlay-soft`、
  媒体预览 `--app-glass-overlay-media`（图片 / 视频的 `FreeModal` 传 `overlayTone="dark"`）；
- 浮层（浮动 header、播放器控制栏、进度预览）用 `--app-glass-float`，
  虚化与饱和都取 `--app-glass-blur-*` / `--app-glass-saturate`；
- 瓦片 veil 只做半透明底 + 高光边，**不挂 `backdrop-filter`**：它逐条渲染、数量随条目线性涨，
  每层都是一张合成层纹理，而背后就是这张缩略图（见 `docs/memory.md`）；
- 同样逐条渲染的小底片（瓦片操作条）在 `TileActionBar`：半透明深底 `--app-glass-chip-media` + `tipDark` 浅图标，
  加描边 / 很薄一层阴影，**也不挂 `backdrop-filter`**；这一档是「可读性底」，**不乘毛玻璃浓度**：
  缩略图明暗不可控，深底浅字才让按钮对任何照片都有同一份对比。透明度只压到「浅图标在纯白照片
  上也读得出来」这一档——再深，底片在缩略图上就是一条黑条，图面细节全被盖掉；
  `opacity: 0` 的模糊元素照样会被提升成合成层，几百片就是几百层（实测 300 片 → 249 层 vs 4 层）；
- 压在媒体画面上的常驻 chrome（预览 header、播放器控制栏）固定浅字，取 `--app-glass-on-*`
  一组，渐变收边走 `--app-glass-fade-media-*`；亮色下 chrome 偏浅，叠一层半透明墨色压住画面，
  浅色图标才压得住，普通弹窗仍走 ink / chrome 自适应，不套这一组；
- 悬停提示（`Tooltip`）也是这套玻璃的成员，但**只给单实例浮层用**：底色压到 68%
  （`--app-tip-bg`，暗色自动反转）、虚化与饱和取 `--app-glass-blur` / `--app-glass-saturate`；
  压在媒体画面上的那档（`tipDark`）仍留 88% 深底，白字要压得住任意画面。毛玻璃要**背后有细节**
  才看得出来——压在纯色空白上就是「没变化」，验收时看压在缩略图上的 tip。前提是它「指到才挂」
  （`useHoverIntent`），同一时刻只有一层合成层；**改成常驻 + `opacity` 进出场就又变成每条一份**，
  几百个条目就是几百层（见 `docs/memory.md`）；
- 业务侧不写裸的 `blur(12px)` / `saturate(1.3)` 这类数值，一律取 `--app-glass-*`；现有档位不够时
  在令牌里加一档，不在页面 / 业务组件里另起一套配方。
- 系统设置里的毛玻璃浓度（`--app-glass-strength`）乘在所有**半透明底色**上：三档遮罩、浮层、
  网站背景的画布雾面与顶栏着色都跟着变（0 即完全透明）；blur 半径、饱和、媒体画面上的深色
  渐变与字色固定，不跟浓度走。置物架自带一套玻璃，不在这套配方里。
- 叠层遮罩（二次确认压在预览上）两层材料会自然叠加、更浓更糊；业务侧不要再手动补一层虚化或加深底色。

### 浮层阴影档位

- **就近弹出面板统一挂 `--app-float-shadow-popover`**（墨色两层软影，系统设置弹层那档）：IconPopoverButton 面板、Select / Combobox 合成下拉（`[data-composed]`）、Menu 操作菜单（`[data-menu-dropdown]`）都取它，写在 `src/styles/global.scss`——本构建组件库不生成可挂钩静态类，局部 scss 哈希对不上；
- 业务侧**不传组件库 `shadow="md"`**：那档中性黑淡影压在浅底上托不起层次；需要阴影就取令牌，不另写 `box-shadow` 数值；
- 居中弹窗（FreeModal）的重影、Tooltip 的玻璃配方是独立档位，不并入就近浮层这一档。

## 弹窗加载态：遮罩 + 转圈，压住整块内容区

这只是弹窗这一层的口径；页面首屏、内容区、条目级的加载形态见 [数据加载态](loading-states.md)。

弹窗框体的开合动画从打开第一帧就开始跑；正文若在动画途中才异步到位，等待层被真实内容
顶换时，框内布局 / 列宽 / 高度会在动画途中二次重排，看着就是闪。

- **异步内容的弹窗，加载中盖一层覆盖整块内容区的遮罩**：遮罩从工作区左上角铺满到右下角，
  连同侧栏列与正文区一起压住，中间居中一枚 `Loader`；不在加载中只给一个正文区里的转圈，
  也不留一块空白或一句占位文案。
- **遮罩压住的是内容区，不动 header**：标题、翻篇计数与关闭按钮属于伴随框架，留在遮罩之上；
  加载中正文不可交互，侧栏目录与正文点击一并被遮罩挡住。
- **刷新是反过来的一档**：正文已经在屏上，重取期间盖的是整扇弹窗（header 一起压住，`RefreshMask`），
  正文不撤不清空；刷新不置 `loading`，`loading` 只属于「正文还没到」（首开 / 翻篇）。判据仍是
  [数据加载态](loading-states.md) 那一问：有旧内容就压遮罩，别把旧内容先抽走。
- **加载态从打开那一刻亮，压到正文到位为止**：正文没到之前遮罩一直盖着，不给空窗；也不压
  一段「太快就不亮」的延迟——空一屏再填正文，读起来就是「点了没反应、然后突然蹦出来」。
  页面弹窗与置物架窗同一口径：两边的开窗动画本来就是同一趟，遮罩都在这一趟里撑住框体。
- **遮罩材料走玻璃软底（`--app-glass-overlay-soft` + `--app-glass-blur-soft`）**：半透明压一层，
  底下空结构隐约可见而不抢注意力；不另起一套底色或投影，与全站浮层玻璃同一配方。
- **加载态从打开第一帧就挂上遮罩，不另造开窗时序**：遮罩→正文是整块摘除，对齐只能降低落差；
  靠「等正文就位再起动画」换来的只是两趟身份切换，观感更差。遮罩与正文都在同一趟开窗动画内完成，
  开窗动画本身归 `FreeModal`（见 `src/shelf/README.md` 的「第一次打开」）。
- 纯等待指示（转圈、进度环）用于「内容形态还没就位」的等待；弹窗正文这类等待用遮罩 + 转圈，
  不再铺与正文同构的骨架条。

## 三层：组件库 → Free 层 → 业务组件

| 层 | 判据（一遍问下来只落一层） | 落点 |
| --- | --- | --- |
| 组件库 | 这个品类还没有 Free 层，也没有「全站只允许一种形态」的口径 | 就地直接用 Mantine |
| `FreeXxx`（项目标准层） | 这一类对象**全站只允许一种形态 / 一套交互**，业务不许越过它直连底层 | `src/components/<分类>/FreeXxx/` |
| 业务组件 | 有业务语义（特殊列、特殊交互、特殊数据形态），但所属品类已有 Free 层 | `src/pages/<Page>/<Name>/`，基于 Free 层加增量 |

- **`Free` 前缀只承诺「某类对象的全站唯一入口」**，不是「包了组件库」：底层是 Mantine、第三方库
  还是自研都行（`FreeTable` / `FreeVideo` / `FreeTruncatedText`）。
- **业务不许越过 Free 层**：品类已有 Free 层时，业务侧再直接 import 底层（`Table` / `Modal` /
  播放器 / `react-markdown` / 自己写截断）就是缺陷——**只有一处用也不例外**；缺 props / 插槽就先给 Free 层加，
  不在业务里另起一套口径。
- **`FreeXxx` 必须真的锁住东西**：尺寸档、边框、表头、间距、键位、加载 / 错误态这类默认外观与
  默认行为。说不清锁什么的，说明它只是组件库的别名，先别建。
- **场景限定不是例外**：只服务弹层面板的 `FreeSelectField`、只服务面板底部的 `FreePanelFooter`
  同样算 Free 层——它们在该场景内是唯一入口、且锁了外观。真正不挂 `Free` 的是「提供某个动作的
  现成实现、不构成某类对象唯一形态」的件（复制、筛选、图标弹层、二次确认、文档预览）。
- **按钮要当锚点也走 Free 层**：需要把图标按钮摆进只容得下一个能接 `ref` 的元素的位置
  （`Popover.Target`、`Tooltip` 这类），用 `FreeIconAction` 的 `tooltip="none"` 只取按钮本体，
  不许因为塞不进去就另抄一份按钮外观。
- **不接第二套渲染栈**：已经该用 `MarkdownPreviewModal` 的场景，页面里再出现 `react-markdown`
  直连、或另起 `Modal` + 渲染器，等同于复制整套组件。

## 盖组件库样式：靠 CSS Layers，不靠加权重

组件库样式统一在 `src/styles/vendor.css` 以 `layer(mantine)` 引入，层序 `reset, mantine`。
写同名单类（`.content`、`.body`、`.title`）就能压过组件库，**不需要**双类名
（`.content.content`）或 `.content .header` 这类抬权重的写法：`@layer` 的先后高于选择器权重，
且与打包顺序无关（dev 与 build 行为一致）。

- 新增 Mantine 子包：在 `vendor.css` 补一行同款 `@import '...' layer(mantine)`，别在业务里单独 import。
- 原生控件兜底（`button` / `input` / `a`）写在 `global.scss` 的 `@layer reset` 里；留在未分层会整体压过组件库。
- 站点级覆盖若必须赢组件库（`body { background: transparent }`），才留在未分层。

## 公共组件按类型分目录

`src/components` **不扁平铺**：公共组件先按类型进分类目录，再放组件目录——
`src/components/<分类>/<组件>/`（例：`src/components/modals/FreeModal/index.tsx`）。

| 分类目录 | 放什么 | 现有组件 |
| --- | --- | --- |
| `modals` | 弹窗外壳与弹窗类组件（阅读弹窗、媒体预览、二次确认） | `FreeModal`、`ConfirmModal`、`MarkdownPreviewModal`、`VideoPreviewModal`、`ImagePreviewModal` |
| `buttons` | 按钮、图标按钮、按钮触发的弹层外壳 | `FreeIconAction`、`CopyIconButton`、`AirDropButton`、`PreviewAirDrop`、`FilterButton`、`IconPopoverButton`、`GroupDivider`、`NoteRowActions` |
| `tables` | 表格基线、排序表头、表格里的文件夹行 | `FreeTable`、`SortableTh`、`CollectionFolderRow` |
| `fields` | 字段 / 输入控件组 | `FreeSelectField`、`FreeSearchInput`、`FreeCheckList` |
| `panels` | 面板级排布件（内容壳、底栏、分组、字段、视图形态、边缘收起按钮、分组标题、分组段外壳、快捷键清单、弹层条目列表、换块舞台、预览筛选面板、集合网格、集合外壳、网格瓦片、瓦片操作条、路径条） | `FreePanelBody`、`FreePanelFooter`、`FreePanelGroup`、`FreePanelField`、`ViewModeFields`、`FreeShortcutList`、`PanelCollapseHandle`、`GroupHeader`、`GroupSections`、`GroupTiles`、`PreviewItemList`、`PreviewSwitch`、`MarkdownPreviewFilterPanel`、`CollectionGrid`、`CollectionShell`、`GridTile`、`TileActionBar`、`PathTrail` |
| `texts` | 文本展示与截断 | `FreeTruncatedText` |
| `feedback` | 加载、空态、提示这类状态呈现 | `PageLoading`、`LoadingMask`、`ContentLoader`、`PreviewCounter`、`TileVeil`、`AppErrorBoundary`、`BuildUpdateNotice` |
| `file-preview` | 把文件内容渲染 / 播放出来的组件（视频、图片、Markdown 文档，后续 PDF） | `FreeVideo`、`FreeImage`、`FreeImageSelection`、`FreeMarkdown` |

- **分类目录一律小写**（`@liangqingda/eslint-config` 1.8.0 起放行 `components` 下一层的分类名单，
  名单在 `config/web-naming-rules.js`；进入分类目录后组件目录仍是 `PascalCase`）；
  `scripts/check-structure.mjs` 再校验一次：`src/components` 下只允许上表这八个分类目录，
  分类目录下只允许 `PascalCase` 组件目录且必须有 `index.tsx`。
- **一个组件只进一个分类**：先看它包的是哪个组件库根组件（`Modal` → `modals`、`Button` / `ActionIcon`
  → `buttons`、`Table` → `tables`），再看它回答的是哪类能力（文本截断 → `texts`，加载态 → `feedback`）。
- **组件目录只放 UI 件**：Context / Provider 这类纯运行期能力桥没有界面，不进 `src/components`，
  落点与 `shelf` / `services` / `settings` 同一形态——`src/<域>/context.ts` 放 Context，
  `src/<域>/provider/` 放 Provider，hook 放 `src/<域>/hooks/`；`check-structure.mjs` 拦
  组件目录里的 `createContext` 与 `provider/` 目录。
- **不新建「杂项」目录**：放不进上表的先回到三层判据——说不清它锁什么，就别提公共，直接用组件库。
- **新增分类要走三处**：`scripts/check-structure.mjs` 的 `COMPONENT_GROUPS`、共享包
  `config/web-naming-rules.js` 的 `reactComponentGroupDirectoryNames`（需发版）、本文件的表；
  只改一处会出现「能建目录但 lint 拦」或「lint 放行但结构检查拦」。

## 命名与位置

| 类型 | 命名 | 位置 |
| --- | --- | --- |
| 项目标准层（某类对象的全站唯一入口） | `Free` 前缀 + 组件名（`FreeTable`、`FreeModal`、`FreeTruncatedText`…） | `src/components/<分类>/FreeXxx/` |
| 能力件（某个动作的现成实现，不构成某类对象的唯一形态） | 能力语义，**不挂 `Free`**（`CopyIconButton`、`FilterButton`、`ConfirmModal`…） | `src/components/<分类>/<Name>/` |
| 业务组件 | 业务语义（`NotesTable`、`TableEditor`…），不挂 `Free` | `src/pages/<Page>/<Name>/` |

**`Free` 前缀的唯一含义是「全站唯一入口」**，不是「包了某个组件库组件」。三条判据从上往下问：

1. 这类东西全站只允许一种形态 / 一套交互、业务不许越过它直连底层？是 → `FreeXxx`
   ——**不看底下包的是组件库还是自研**（表格、弹窗、输入、图标按钮、搜索框、视频播放、PDF 预览、
   文本截断都属于这一列）。
2. 它只是某个动作的现成实现，各场景按需要选用、并不构成某类对象的唯一形态？→ 不挂 `Free`
   （复制、筛选、图标弹层、二次确认、文档预览是一套能力，不是某类对象的唯一入口）。
3. props 里出现只有某一页才成立的语义（某页的筛选项、某页的文档结构）？→ 它不该在
   `src/components`，回 `src/pages/<Page>/`（判据见 `docs/reuse-boundaries.md` 落点表的
   「两者都不提」一档）。

边缘情形回同一条判据问：**这个场景内，这类对象是否只允许一种形态 / 一套交互。**

- 是，哪怕它底下没有现成的组件库组件，也留 `Free`（锁住的可以是布局 + 组件库小件组合）；
- 不是，只是某个动作的现成实现 → 能力件；只是某一页的语义 → 回 `src/pages/<Page>/`。

**判的是对象，不是功能**：一个功能先拆成外壳 / 主对象 / 贴在主对象上的交互（缩放、框选、
播放控制）/ 业务动作，逐个问上面三条；业务组件私有目录里「只此一处」的交互也要过一遍，
别让它跟着整块功能一起借住在业务里。选型表写的是当前落点，不是判据——落点变了就改这张表。

判据不看「底下包的是谁」，也不看现有清单里有没有同类组件。

示例：`FreeModal` 锁框体 / header / 正文区外观与键位（底下是 Mantine `Modal`）；`FreePanelFooter`
锁面板底部布局 + `Button` subtle 小号（底下没有现成组件）；`PageLoading` 是页面 chunk 的占位实现，
不构成「全站加载态唯一入口」，所以不挂 `Free`。密码框不另立组件：它是 `FreeInput` 的一档
（`type="password"`，遮罩与「眼睛」一起锁在里面），单独封一层就等于同一类对象有两个入口。

目录结构与其它组件一致（见 `docs/code-splitting.md`）：`index.tsx` + `types.ts`（需要跨文件共享时），
要写自己的样式才加 `index.scss`，一个 `index.tsx` 只放一个组件。

## 公共件契约索引

按上方选型表确定组件后，查 [组件目录](../src/components/) 下对应分类的 `<组件>/README.md`。公共组件新增或改名时同步所在目录的说明，结构检查负责核对说明文件是否存在。

## 交互键位归外壳

通用判据（同一交互只落一处、键位与 tooltip 标注一起上提）见 skill《UI 分层与唯一入口》。

本项目落在 `FreeModal` 目录下的 hooks：`Esc` / 空格 / 翻篇 / 全屏 / `M` / `L`（内容列表）只在那里挂；
业务组件只传 `nav` / `headerActions` / `onClose` / `shortcutsEnabled` 这类中性参数，自己不 `addEventListener`。
给已有弹窗新增 header 操作也按这条判：先问另一扇弹窗有没有这个操作、它是哪个键；有就一次上提，
键位、通知与 tooltip 键位标注一起搬。`check-structure` 拦业务层自己监听 `keydown`，但「只加按钮
没挂键」看不出来，仍需手动对。

**全站快捷键**（不归属某一扇弹窗、页面与弹窗里都生效）归 `layouts/BasicLayout`：键位常量与
顶栏设置里的速查表都读 `@/utils/global-shortcuts`，监听与展示同一次改动、同一份来源；
弹窗内的键位仍归 `FreeModal`，页面级键位归 `MenuContentLayout`，三处不互相登记。

## 焦点环

**全站不画焦点环**：`:focus-visible` 的描边在 `src/styles/global.scss` 统一关掉，组件不要再自己补
一圈 outline / 背景标线来表示键盘焦点。快捷键、`Tab` 序列与焦点陷阱照常工作，只是不给视觉提示；
这是明确的产品口径，不是漏样式。

## 可点击整块的光标与 hover 反馈

能点的整块（卡片 / 行 / 瓦片 / 可点的提示）hover 给 `cursor: pointer` 与一层浅底；只点局部的按钮、链接靠组件库自带的光标与 hover，不用补。

- 组件库只把 pointer 与 hover 底色给按钮、链接这类交互控件；自己封的「整块可点」容器要在它自己的 `index.scss` 里写。
  判据：鼠标移上去时，用户能不能单点这一块完成一个动作——能就写，别指望默认光标猜到。
- hover 底色取语义令牌（`--mantine-color-default-hover` 这类，随主题自动反转），不写死灰值；
  卡片本身带状态色（提示的红 / 青 / 橙）时也别拿主色兜底，底色只做「可以点」的暗示。
- **整宽的文字条**（分组段体的展开条、代码块的折叠条）不靠组件库的默认 hover：`subtle` 自带的 hover 是主色 light，
  铺满一整行会被读成选中态、把「展开」这种次要动作顶到主操作一档。这两条都铺在 `--app-surface-subtle`
  那档面上（内容凹槽、代码块底），hover 取同面那一档 `--app-surface-subtle-hover`——亮色往墨色压一档、
  暗色比底面亮一档；**不要用偏白的 `--mantine-color-default-hover`**，它比凹槽底还亮，整条白带比主色底更抢眼。
  只改 `--button-hover` 这一个变量，文字色与按下 / 禁用仍归组件库算。
  **这个变量只能行内给**（`style={…}`）：组件库把 `--button-*` 整组写在元素的行内样式上，写进 `.toggle` 类里会被它压掉，
  编译不报错、界面照旧，只能靠实测 hover 背景色才看得出来。
- 组件库在元素上写死内联 cursor 时（示例：通知卡片是 `cursor: default`），类选择器压不过内联样式，
  只能带 `!important` 改回来，并在注释里写明是被谁的内联样式压住。
- 目标是组件库 / 布局写在 DOM 上的**全局类**（示例：`<Notifications className="app-notifications">`）时，
  规则只能写 `global.scss`——`src/` 下其余 `.scss` 都会被隐式转成 CSS Module、类名带哈希，
  生成的选择器对不上那个全局类，规则静默失效（编译不报、产物也看不出少了一条）。

## 滚动边界（固定底栏的实线 / 软影切换）

面板「内容区滚动 + 底部固定收尾行」时，收尾行上方平时是一道**实线上边框**；内容还没滚到底，
这条实线换成**向上软影**（下面明明还有内容，实线等于假的边界），滚到底后软影撤掉、实线回来。
判定与外观分开落：

- **边界判定**走 `@/hooks/useScrollEdge`：订阅滚动 / 窗口 resize / 子树节点与尺寸变化，
  返回是否还没滚到底；滚动事件 passive、rAF 合帧，挂载与内容补排后重算。业务不自己读
  `scrollTop / clientHeight / scrollHeight` 拼一套判定。
- **外观**收在 `FreePanelFooter` 自己身上：常驻 `border-top: 1px solid var(--app-panel-footer-line)`，
  这个令牌亮暗**方向相反**——亮色比 `--app-line` 淡得多（弹层底 `#f4f7f5` 上不显硬），暗色比
  `--app-line` 亮（暗底上再淡就消失），不要合并成一档；
  判定为「还能往下滚」时传 `scrolling`，组件把上边框置透明、换挂 `--app-float-shadow-edge`
  软影（亮色轻墨、暗色纯黑，与浮层影同套分主题口径），页面不写死墨色透明度、也不自己写这组样式。
- 内容本来就不超一屏（不可滚动）时永远只有实线上边框；判定余量留 1px，避免收尾余量把状态抖出来。
- **留白口径**：弹层框体（`IconPopoverButton`）自身零 padding，四周留白分两层收口——内容壳 `FreePanelBody` 给四向留白（默认 12，紧凑面板 8），底部收尾行 `FreePanelFooter` 自己给上下 10、左右 12，两处各管各级、不互相让，也不另加 gap。内容壳**没有按场景传的留白/撑高开关**：四向永远保留、高度随内容；要「内容中间滚、footer 沉底」就把内容壳放进调用方自己的滚动区（滚动区做面板的 flex 子项），撑高与收缩归滚动区。自带行内留白的整列菜单（`PreviewItemList`）留白收在列表根，不走内容壳。滚动条贴住弹层右缘、不压内容，由滚动容器的 `scrollbar-gutter` 让位。

## 面板文案口径：默认不加边界说明

筛选 / 设置这类表单面板，控件标题之外**不再补**「只影响列表、不改笔记」「勾选后会露出…」之类
解释操作影响范围或规则的边界 / 口径说明；`FreePanelFooter` 也不提供这类左侧文案。除非明确要求，新面板
不要加。二次确认弹窗的后果警示、命中计数、空态、错误提示、路径显示等功能性信息不在此列。

## 例外：编辑器表层的输入控件

只有 `BlockEditor` 这类**编辑器表层**允许出现原生 `<input>` / `<textarea>`：单元格输入框、
块源码文本框要贴着格子排、字号与行高跟着编辑器走，而组件库的 `TextInput` / `Textarea` 会套一层
root 容器并带上自己的高度 / 内边距 / 边框体系，全部覆盖反而更难对齐。放开的前提：

- 必须在组件里写一行注释说明理由（写不清的就是「瞎写」）；
- 只限编辑器表层，不扩散到普通表单——表单、设置项一律用 `TextInput` / `Select` 等，搜索框走
  `FreeSearchInput`。

## 封了壳就只走壳

通用判据见 skill《UI 分层与唯一入口》。本项目由 `scripts/check-structure.mjs` 拦：`Modal` /
`Table` / `TextInput` / `ActionIcon` 只许出现在对应的 Free 组件里，别处 import 一律报错；
例外只有在脚本白名单里登记过才放过——当前只有一处（`ProseFontControl` 的 `A-` / `A+`），
且必须同时写在本文件与对应组件的 README。尺寸 / 语气这类档位差异不算例外：缺档位就给 Free 层加
（示例：顶栏那组控件用 `FreeIconAction` 的 `soft` 语气，不进白名单）。
**新增例外等于同时改脚本、改文档、写理由**，不写理由的一律按「漏改」处理。

## 表格文本列口径

所有表格（含以后新增的、含预览弹窗里的 Markdown 表格）每一列的文案**最多两行**，超出省略、hover / 键盘聚焦弹全量：

- 数据单元格两行以内自然排版，第三行起由 `FreeTable.Td` 内层 `.cell` 的 `line-clamp` 收掉；表头标题（th）仍一律单行，窄列标题也不许折成两行。编辑器输入网格（`FreeTable` 的 `editable` 档）不包 `.cell`，输入框原样占满单元格。
- 文本单元格走 `FreeTruncatedText`，表格列宽会随窗口 / 分栏变，统一传 `ellipsis="end"`（尾部省略，按当下宽度现量）并传 `lines={2}`（两行后截断，按高度判断是否被截断）。
- 长描述单独成一列，不折进标题单元格当副行；标题列同样吃两行上限，不允许多于两行撑高行高。
- 业务不手写 `white-space: nowrap` + `text-overflow: ellipsis` + `Tooltip` 的组合，也不自己给每条常驻 tooltip——截断判断与「指到才挂 tip」都归 `FreeTruncatedText`。
- 数字 / 日期列只保证等宽对齐，宽度按「整条装下」给，不靠省略号收；它们本身是短值，仍只会显示一行。`embedded` 详情表同样两行，只有编辑器输入网格不参与。
- 富内容单元格（行内代码 / 链接混排，如预览弹窗的 GFM 表格）走 `FreeTruncatedText` 的 `children` 档：`lines={2}` 走两行 clamp，display 与 tip 都是原样节点，不做 middle 拼法、不比对原文；Markdown 里作者手写的键值表也最多两行。
- `td` 上只挂宽度 / 对齐 / 结构类；文字颜色、字号、`display` 这类外观类挂内层 `FreeTruncatedText`（或单元格内的包裹元素）。把 `display: block` 带到 `td` 上会把它从 table-cell 布局里挤出去，底边与同行其他单元格错位，行分隔线看起来断成几截。
- 表格名称列字号全站同一档：主标题 / 名称 `0.8rem`，描述 / 分类 `0.76–0.78rem`，日期 / 序号等弱参照列 `0.74rem`；新增表格不得在名称列另起一档 `0.82rem` 或直接吃组件库默认 `0.875rem`。
- 单元格缺值不留白：统一显示占位符 `EMPTY_CELL`（`@/utils/empty-cell`，弱色 `--app-ink-faint`）。业务表在取值处兜底；`FreeTable.Td` 结构层再兜直出的 `null` / `undefined` / 空串 / 纯空白 / 空数组；Markdown 预览弹窗的 GFM 表在 `ProseTable` 的 `td` / `th` 覆盖里按纯文本判空兜底。操作列、跨列铺满行与编辑器网格不兜底；数据库结果表的 `NULL` 仍单独成态，空串按原值显示。
- 单元格内跟随前文的徽标（`Badge`）走表格 tag 口径：包裹层 flex / `Group`，间距 **8px**、`align-items: center`，徽标 `flex: none`；细则与色板见 [徽标规范](badge.md) 的「表格里的 tag」。

## 表格列宽口径

列宽只有两种给法，按「这一列的文案长度会不会随数据变」区分：

- **不会变**（枚举、时间戳、图标操作这类）：写固定 `rem`，按内容一次定死，窗口变宽也不跟着拉长——拉长只是把宽度从正文列手里抢走。
- **会变**（标题、名称、描述）：只让一列吃剩余宽度。不写宽度的列在 `table-layout: fixed` 下平分剩余空间，所以需要主次时给主列写表宽百分比、其余正文列留空；两列主次相当就都留空、让它平分。

**列顺序：吃剩余宽度的留空列排到末位。** 所有定宽列在前，留空吃剩余的次要正文列排在定宽列之后、操作列之前的最后一位——不要夹在两组短值列之间，否则剩余空间会摊在它右侧、与下一个定宽列之间空出一大段。首列主标识（名称 / 标题 / 表名）保留首列：主列要主次分明时给表宽百分比，不靠留空吃剩余。动态结果表（列由字段决定）例外：吸收列位置跟随结果字段顺序，不为此重排列。

`rem` 取多少：**装下真实数据里九成的内容即可，不为最长值兜底**。列宽是给常态留的位置，尾部那一成长内容由省略 + hover tip 自己解决；照着最长一条量宽，等于让 90% 的行长期留白、还从正文列手里抢走宽度。

### 列宽要跟着内容走，不是按类型拍一个数

`rem` 的数值来自这一列的真实数据（页面上就在渲染真实行，直接量），量完再看两条一眼可判的反例：

- **短值列不许和正文列差不多宽**。布尔、序号、状态这类列宽出正文列一截，等于白占正文宽度、逼着真正要看的列去省略——判据是「两列在屏幕上宽度接近，但一列的内容普遍不到列宽的一小半」。
- **格式固定的列不许截断**。时间戳、日期、金额这类长度确定的列被省略号截掉，是宽度给错了，不是内容太长；它们得能整条装下（时间戳按「日期 + 时间 + 毫秒」算）。
- **不为最长值兜底**：短值列按「活生生的值 + 表头标题」定宽，`text` 这类正文列取到九成；两者都要算表头，表头标题一律不折行。

### 动态列的表格按采样内容算宽

列由数据决定、写不成固定 `rem` 的表格（数据库数据浏览、SQL 结果这类），按下面四步给宽，落点见 `src/pages/DatabasesPostgres/utils` 的 `planColumnWidths`：

1. **类型先归一**。同一份结果会收到两套类型口径：`pg_type.typname`（`int4` / `varchar` / `timestamp`）与 `format_type()`（`integer` / `character varying(50)` / `timestamp without time zone`）。档位表两套都要收，认不出的落文本档，归一是组件自己的事。只认一套的后果不是「某列宽一点」，而是**整张表退回所有列平分**：短值列白占宽度、定长列被挤断——两个查询口径之间切换一次就会复发。
2. **量内容**。每列取表头标题与采样行（前 100 行）里最长的一条，按字符宽折算（ASCII 记 1、CJK 记 2），夹进这一档的最少 / 最多字符数；「最多」那一档就是「不为最长值兜底」的落点——但它只压数据值，**不压表头**：表头是固定文案，被省略号截掉没有替代读法，封顶至少放到表头自身的宽度。
3. **宽度写成 `calc(Nch + 内边距)`**。`ch` 跟着根字号流体缩放、与 `rem` 同源，比给动态列拍一个 `rem` 更贴内容；内边距按 `border-box` 把 `th` / `td` 的左右内边距补回来。`N` 在量出来的字符数上再留 **1 字符余量**：表头排序图标要占位、`tabular-nums` 与 `ch` 还有亚像素差，只按字符数卡死时，刚好 N 位的值（`oid` 的 `1213`）会被截成 N-1 位加省略号。宽度写在 `colgroup` 的 `col` 上，`th` / `td` 不再各挂一份宽度类——一列只有一处声明。
4. **只留一列吃剩余**。文本列里挑采样最长的那一列不写宽度（fixed 布局下它吃剩余），其余列按内容定死；没有文本列（整表都是短值列）时退而让最宽的一列吸收。动态表不重排列：吸收列留在结果字段原本的位置，不为「放末尾」调换字段顺序。

两条附带的：**不写 `px` 死宽、单列不用 `min-width` 兜底**——fixed 布局按第一行（或 `colgroup`）声明的 `width` 分配，`min-width` 基本不生效，写死 px 的结果是窄屏横向滚动、宽屏空出一大片；**百分比之和别顶到 100%**，`rem` 列另占一份，加起来超了同样横向滚动。动态列表格是唯一例外：允许给**表格总宽**一个 `min-width`（各列字符数求和 + 内边距）兜住窄屏，窄了就横向滚、不压列，单列仍然不放 `min-width`。求和时**吸收列按它自己的字符数计**，不许退到这一档的最少字符数：窄屏下吸收列拿到的是「总宽 − 其余列声明」，按最少算就是让唯一的长文本列只剩一个下限宽度，读者最想看的那列反而最先被压成省略号。

这道总宽下限只在**承载它的容器能收缩**时才起作用：表格外面那条链通常全是横向 flex，每层 `min-width: auto` 的自动最小尺寸取内容宽，宽表会把 `.content` 一路撑到表格宽、滚动视口跟着变宽，于是永远没有横向溢出、超宽部分被页面 `overflow: hidden` 裁掉。判据是量视口 `clientWidth` 与 `scrollWidth` 是否相等——相等说明先被撑开的是容器，不是表格；修法是在链路最外层那个横向 flex item 上写 `min-width: 0`。

## 滚动区滚动条口径

滚动区（`ScrollArea`）里**只该有一条横向、一条纵向滚动条**，都由组件自绘（`.scrollbar` / `.thumb`，表格 6px），原生条一律不画：`global.scss` 在 `[data-scrollarea-viewport]` 上把 `scrollbar-width` 设成 `none`，并补一条 `::-webkit-scrollbar { display: none }` 给 WebKit。

这一条必须写在项目的全局样式里，不能指望组件库自带：Mantine 自己的 `scrollbar-width: none` 落在 `@layer` 内，会被全局那条**无 layer** 的 `* { scrollbar-width: thin }` 整条压过（无 layer 优先于 layer，跟特异性无关）。一旦被压过，视口上就是「自绘条 + 原生 thin 条」两条并排、错开几像素——判据是量视口 `getComputedStyle` 的 `scrollbar-width`，应为 `none`，看到 `thin` 就是被压回来了。

业务不要给滚动区单独写 `scrollbar-width` / `::-webkit-scrollbar`：要么退回原生条、与自绘条叠成两条，要么把自绘条挡掉。原生条那套细滚动条样式只服务整页滚动（`html`）与原生滚动容器。

## 表格固定列口径

所有独立表格（非 `embedded`）首列左吸、操作列右吸，由 `FreeTable` 默认给出，业务不另写：左右滚动时首列与操作列钉在原地位，滑过去的内容从它底下走。

**装得下的表格看不出固定，属正常**：列宽按百分比与固定档分完、配合 `table-layout: fixed` + `width: 100%` 时表格总宽永远等于容器宽（`scrollWidth === clientWidth`），没有横向余量就没有「钉住」的可见效果——笔记页、知识库这类五列左右的表都属这一档。只有列宽之和被 `min-width` 兜住或按内容求和超出容器的表（数据库数据视图那种几十列）才真的横向滚、才看得见首列不动。判据是量视口 `scrollWidth` 与 `clientWidth`：相等就说明这张表不需要横向滚动，别去查 `sticky` 有没有生效（固定规则本身对全站独立表格一视同仁）。

右吸只认操作列，不认「最后一列」：操作列必须用 `FreeTable.ActionTh` / `ActionTd` 那一组（顺带拿到居中对齐与按钮组口径），末列若是注释、语句这类宽文本列就让它跟着一起滚——吸在右边会盖住正在看的内容。跨列铺满的行（空态、分组段头，带 `colspan`）不吸；`embedded` 表格没有自己的横向滚动，不参与固定。业务不要在单元格上自己写 `position: sticky` / `left` / `right`。

横向滚到中间时固定列外沿还要压一道**压边影**（形状同 antd 的固定列阴影）：首列往右投、操作列往左投，画在固定格外侧 24px 的伪元素上，颜色取 `--app-table-pin-shadow`（浅色墨色淡影、暗色纯黑，与浮层阴影同一套判据）。出现条件不是「有没有溢出」而是「滚没滚到边界」：组件按视口 `scrollLeft` / `scrollWidth` 写到外框的 `data-ping-left` / `data-ping-right` 上，滚到两端就收掉——到底了没有内容再从底下过来，影留着像一道多出来的边线；一屏装得下时两侧都不出。伪元素只描影、不铺底色，固定格的 `background: inherit` 与行 hover 不受影响。业务不另写，`embedded` 不参与。

## 自检

```bash
# 越层直连、组件目录缺 README、手写单行省略：pnpm lint 里的 check-structure 已拦，这里只做自查
pnpm lint

grep -rn "<table\|<button\|<input\|<select" --include="*.tsx" src
```

`check-structure` 现在会报的几类：越过 Free 层直连（`Modal` / `Table` / `TextInput` / `ActionIcon` /
`Checkbox` / `Radio` / `react-markdown`）、公共组件目录缺 `README.md`、样式里自己写
`text-overflow: ellipsis`、业务层自己监听 `keydown`、逐段铺行却不用 `GroupHeader`。

不是要求零命中，而是**每一处命中都要说得清**：组件库没有对应能力，或只是纯语义容器。
说不清的，改成组件库组件；同类形态全站只该有一套的，封 `FreeXxx`；有业务特殊能力的，
基于 `FreeXxx` 封业务组件。
