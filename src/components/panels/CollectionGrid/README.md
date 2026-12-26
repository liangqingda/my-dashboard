# CollectionGrid

（公共组件：本地文件 / 笔记的「文件夹 + 条目 + 路径条」浏览网格，全站唯一一套）

可下钻的文件夹 / 条目瓦片网格。技术方案、技术笔记、英语笔记、英语知识库、公考五页的
「网格」视图都走这一份；观感对齐文件页网格（`--app-content-well-bg` 凹槽、12px 等距留白、16:10 图源位、
hover 底色与图标放大一档）。打开「分组展示」时按条目类型切成可折叠段，段外壳与文件页共用 `GroupSections`。

路径条与「撑满剩余高度」的外壳不在这个组件里：它套在公共 `CollectionShell` 内（路径条固定在上，
8px 间距只在那儿排一次），同一页的表格形态也套同一个壳——两档切换时路径条位置与留白不变。
表格形态里的文件夹行走公共 `CollectionFolderRow`，与这里的文件夹瓦片读同一个 `trail.node.folders`。

**一格长什么样不在这里**：瓦片外壳走公共 `GridTile`，顶部路径条走公共 `PathTrail`（外层套 `CollectionShell`），
文件页的文件夹 / 文件 / 应用三种瓦片与它是同一份外壳——改圆角、间距、hover、拖拽态只改那两个公共件。

## 什么时候用它

**以后凡是「展示本地文件 / 笔记、能按文件夹一层层点进去」的页面，都用这一份**，不再在页面里自拼
瓦片网格（程序坞页也复用它：没有文件夹层、也不画路径条，只有一列按来源分组的条目瓦片）（结构检查 7.8 会拦 `IconFolderFilled` 出现在 `CollectionGrid` 与 `src/pages/Files` 之外）。
要新增能力（行操作、多选、拖拽、缩略图）时先加在这里或其钩子 / `GridTile` 上，再让各页跟上。

## 职责边界

- **只排「这一层有什么」**：文件夹（键 / 名称 / 计数）与条目（键 / 名称 / 补充文案 / 状态徽标）由页面算好，
  组件不判断分类归属、不读业务数据、不排序。
- **下钻状态不在组件里**：当前打开到哪一层归 `hooks/useCollectionTrail`（树由页面给，按当前键走一遍，
  中途缺失就停在还能走到的上一层）。页面自己拿 `trail.node.entries` 当预览翻篇的作用域。
- **回上一层（`⌘↑`）也走公共件**：钩子给 `canGoUp` / `goToParent`，页面把它挂到 `MenuContentLayout` 的
  `onNavigateParent`（`onNavigateParent={trail.canGoUp ? trail.goToParent : undefined}`，表格与网格同一条键位）。
  键位监听只在 `MenuContentLayout` 里，页面不自己监听 `keydown`；所有用 `CollectionGrid` 的网格都要挂，
  别只在文件页挂一份。
- **条目悬停操作三颗：加入 / 移出程序坞、复制、隔空投送**，都浮在图源盒右上角同一条操作条里，
  走公共 `NoteRowActions`——与表格行、看板行同一份图标、文案与冒泡口径。每颗各自按页面给不给出现：
  `entries[].copy` 给了就有复制（`text` 写进剪贴板，笔记页是相对路径、英语知识库是记录 ID），
  `entries[].dock` 给了就有程序坞（`docked` 决定去画「加入」还是「从程序坞移除」，`onToggle` 收到的
  是按钮本体，当飞入起点），`entries[].airdrop` 给了就有隔空投送（投这一份本地文件，排在复制之后；
  非 macOS / 纯静态托管由那颗按钮自己收掉）。**三个值都由页面给**——组件不判这段文本是什么，
  也不替页面拼、不自己调 `useNoteDock` / `useRecordDock`。文件夹没有路径也没有对应的坞条目，
  三颗都不给；记录集（`learning-records/*.json` 这类数据条目）没有独立文件可投，不给 `airdrop`。
  删除这类要确认的写操作仍留在表格与详情弹窗里。
- **它跟文件页是同一条操作条**：底片走公共 `TileActionBar`（深底 + `tipDark` 浅图标 + 折行），
  角位由这里自己的 `index.scss` 给（`top` / `right` 4px，与文件页同一个角），不抄底片配方。
- **外观下沉**：文件夹 / 条目的图源与文案拼成 `GridTile` 的 `media` / `label` / `meta` / `badge`；
  这里只留图标常量（文件夹 96 / 条目 72）、凹槽与滚动视口的布局。
  条目摆的不一定是图标（程序坞页的图片 / 视频条目摆缩略图、播放器图标），盒形态由 `entries[].mediaBox` 透传给 `GridTile`，
  这里不判断「什么图该配什么盒」——那归 `@/utils/media-cover` 的封面档口径。
- 滚动只发生在凹槽内；换筛选后由页面通过 `viewportRef` 把滚动位置拉回顶部。

## Props（`types.ts`）

| prop | 作用 |
| --- | --- |
| `trail` | 路径条分段；最后一段是当前文件夹，不传 `onClick` 只展示（第一段自动配「家」图标 `IconHome`，与文件页面包屑的根同一颗）。**整个不传就不画路径条**——程序坞页没有层级可退，不占那一条 |
| `folders` | 这一层的文件夹：`count` 是这棵子树的条目数；分组展示时自成「文件夹」段，段位见 `groupOrder` |
| `entries` | 这一层的条目：`icon` 图源（不给走默认文档图标；程序坞页按条目类型给缩略图 / 播放器图标 / 种类图标）、`mediaBox` 图源盒形态（`GridTile` 的四档，默认铺满 16:10；条目摆的是缩略图或播放器图标时由页面按封面档给），`contentAnchor` 这一格是哪条内容（落到 `data-content-anchor`，弹窗 / 程序坞窗关掉时按它缩回这一格；程序坞页用它接住从瓦片打开的坞窗），`meta` 一行补充文案、`tag` 末行状态徽标（`{ label, color }`，排在 `meta` 之后，中间隔一条短竖线，外壳统一渲染成 Badge）、`group` 这一条属于哪个类型段（`{ key, label, hideTag?, labelInteractive? }`，分组展示按它切段；`label` 收文字或节点——节点用于路径这种段名，如程序坞页；`hideTag` 见「分组口径」；`labelInteractive` 见「段头」；不分组的页面可以不给，真开了分组会一起收进「其它」段）、`updatedMs` 最近更新时间（毫秒，段序按段内最新一条倒序）、`copy` 给悬停复制的文案与值（`{ label, text }`）、`dock` 给程序坞那颗的去向与动作（`{ docked, onToggle }`）、`airdrop` 给隔空投送那一份的目标（`{ path }` 绝对路径 / `{ source, name }` 仓库键 + 相对路径，见 `src/contracts/files.ts`；不给就没有这一颗） |
| `countUnit` | 文件夹计数单位（「篇」「条」） |
| `empty` | 空态文案：页面按「筛过没有」与「这一层本来就没有」给不同说法 |
| `onOpenFolder` / `onOpenEntry` | 进下一层 / 打开一条 |
| `grouped` | 分组展示：文件夹自成「文件夹」段，条目按 `entries[].group` 切成可折叠段（段外壳走公共 `GroupSections`）；收起状态在会话内保留，下钻换层不清空 |
| `groupOrder` | 文件夹与条目的先后，分组段序与平铺瓦片顺序都按它：默认 `folders-first`（文件夹在前）；笔记页把笔记当主角、文件夹只当入口时传 `entries-first`，笔记全在前、文件夹垫底 |
| `groupDefaultOpen` | 分组时首次进来展开哪几段：默认 `all` 全都摊开；`first` 只展开顺序上的第一段（程序坞页：组多，进页面先只露第一组） |
| `groupAccordion` | 分组时打开某一段是否收起其它已展开的段（手风琴）：默认否，各段各管各的。程序坞页读系统设置（「程序坞 > 分组展开」）传进来 |
| `viewportRef` | 内部滚动视口，页面换筛选后回顶用 |
| `loading` | 首屏按容器列数铺「一行零两块」骨架瓦片（`hooks/useSkeletonTileCount`）；已有旧内容时改盖 `LoadingMask`（毛玻璃遮罩，旧内容留在下面） |
| `tileWidth` | 瓦片宽度基准（px，默认 180，与文件页默认档一致）：列数仍按容器宽度折，列宽不小于它；骨架块数按同一个基准折算。程序坞页也取这一档，不另开 |

## 分组口径

- 分组的依据由页面给：要分组的页面每条都带 `group`（各页的类型就是自己的条目形态——技术笔记与语法讲解
  「Markdown」一段、英语笔记「Markdown / 已归档」、知识库按学习状态、公考「知识点 / 错题 / 练习记录」）。
  组件不判断类型归属，只按 `group.key` 归并（`utils/group-entries`）；没给的条目收进「其它」段，不会凭空消失。
  技术方案、面试题、前沿动态三页不分段，既不给 `grouped` 也不给 `group`。
- 段序：默认「文件夹」段在最前，页面传 `groupOrder="entries-first"` 时反过来（笔记段在前、文件夹段垫底）；
  平铺时这两拨瓦片的先后跟着同一档走，分组与平铺不会各排一套；
  「文件夹」不产生时条目段直接占满这一层。条目段之间与文件页分组同一口径——按段内最新一条的 `updatedMs`
  倒序；段内顺序不动，沿用页面已排好的顺序。现在用 `entries-first` 的是技术笔记与英语语法讲解两页
  （`src/study`），文件页、英语笔记、知识库、公考仍是「文件夹」在前。
- **分组时段头已经说明类型，瓦片末行不再重复压同名徽标**（`tag` 由这里收起）——与「分组表格把分类列整列收起」同一条
  判据。平铺时照常显示。段头写的不是类型名、而是路径这类不含类型的话时，条目给 `group.hideTag: false`
  把徽标要回来（程序坞页：段头是「技术 > 笔记 > 文件夹链」，视频那枚「已就绪 / 未就绪」得留着）。
- `folders` 在分组模式下自成「文件夹」段（段键 `folder`），段位由 `groupOrder` 定；
  它们是分类 / 目录入口，不参与条目段的归并与排序。
- **段名里带可点控件时给 `group.labelInteractive: true`**（原样透传给 `GroupSections` → `GroupHeader`）：
  段头不再整行折叠，折叠只归段名左侧那颗箭头，段名里的可点段各接各的点击。
  程序坞页就是这一档（段名是 `PathTrail` 的路径，每段点了跳那一页 / 那一层）。不给就是老结构，
  段名必须自己不可点。
- **初始展开与「只留一组」走入参，不写死在这里**：收起状态仍归 `hooks/useGroupCollapse`，页面用
  `groupDefaultOpen` 定首次展开哪几段（默认全展开）、用 `groupAccordion` 定打开一组是否收起其它组（默认否）。
  两档都要按段在页面上的渲染顺序认，所以钩子拿的是这里排好的段键（`folder` 段与条目段按 `groupOrder` 拼）。
  初始收起只在用户还没动过时生效，一改就落成显式集合，条目被移走导致段增减也不会把手上开着的那组弹回去。
- 下钻层的地址口径只有一份：`constants.ts` 的 `TRAIL_QUERY_PARAM`（`'path'`）与
  `utils/trail-url.ts` 的 `trailUrlOf(pathname, keys)`（空链就是页面本身）。页面把它传给
  `useTrailWithUrl`，页面之外（程序坞页段头）拼「直达某一层」的链接也读它——别在两处各写一个字面量。


## 坑

- 图源盒、名称行数与 hover 放大都由 `GridTile` 锁定，别在页面或这里给瓦片补 transform / 圆角。
- `tileWidth` 只定「列宽基准」，不是每格固定宽度：列数仍按容器宽度折、余量按列均分；
  换档走 `--tile-width` 这一个 CSS 变量，别在页面或这里另写 `minmax`。
- 状态徽标（`entries[].tag` → `GridTile` 的 `tag`）排在末行补充信息之后、中间隔一条短竖线；页面只给文案与语义色，胶囊由外壳统一渲染，别在页面里自己拼 `Badge`，也不要再在图源上压角标。
- 操作条在**右上角**（`.entryAction`，`top` / `right` 4px），与文件页瓦片同一个角、同一档内缩：
  底片与按钮外观归 `TileActionBar` + `NoteRowActions`（`tipDark` 档），这里只给定位与图标尺寸；
  显隐仍由 `GridTile` 的操作层统一管，别在页面里再给瓦片补绝对定位。
- 名称与 `meta` 都走 `FreeTruncatedText`（`GridTile` 内部），别在样式里自己写 `text-overflow`（结构检查会拦）。
- 空态只在 `!loading && 这一层为空` 时出现：首屏读取时先铺骨架瓦片，别先闪一句「还没有笔记」；判据见 `docs/loading-states.md`。
- 分组展示的段外壳走公共 `GroupSections`（分割线只认相邻的两个段）：别把空态、提示条插进段列表中间，放在段之外。
