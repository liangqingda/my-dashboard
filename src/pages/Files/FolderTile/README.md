# FolderTile

网格里的一条**子文件夹**瓦片：图标在上、名称在下，可被拖起，也是拖拽的放置目标；
hover 浮出的按钮里有「用 VSCode 打开」「在访达中打开」两颗外部入口。

外壳（版式、圆角、hover、拖拽 / 落点 / 搬家的态样式、操作组显隐）走公共 `GridTile`，这里只给图标、计数文案、进度条与按钮组。

## 职责边界

- 渲染文件夹外观与拖拽落点状态；打开哪一层、移动判定归 `DirectoryGrid` / 拖拽 hook。
- 与 `FileTile` 共用外壳 `GridTile` 与遮罩、待拖拽态口径，但落点相关状态只文件夹有：`dropActive` / `progress` / `dropBlocked`（映射成 `state.dropActive` / `state.dropBlocked` / `state.moving`）。

## Props 要点

| 分组 | 字段 | 口径 |
| --- | --- | --- |
| 打开 | `loading` / `onOpen` | 正在打开时按钮不可点、计数位置显示进度 |
| 拖拽 | `onDragStartEntry` / `onDragEnd` / `onDragOver` / `onDragLeave` / `onDrop` | 起拖、结束、经过、离开、松手放入 |
| 落点态 | `dropActive` / `progress` / `dropBlocked` | 悬停目标；直接拖模式下接着画 `done/total` 进度；禁用落点（自己在待拖拽区）画虚线圈并压暗指针 |
| 选中态 | `dragging` / `pending` / `hideActions` / `tipOff` / `iconSize` | 与文件瓦片同口径（待拖拽模式下只留待拖拽按钮）；`iconSize` 在应用目录里与应用图标同尺寸，不传按瓦片宽度自适应 |
| 条目动作 | `onEdit` / `onRequestDelete` | 改名、删除（先弹二次确认） |
| 外部打开 | `onOpenInEditor` / `onOpenInFinder` | 用 VSCode 打开（整层作为工作目录）/ 在访达中打开；不传就不画那颗 |
| 待拖拽 | `onTogglePending` | 把这一条加入 / 移出待拖拽区；整张瓦片作为 `sourceEl` 交给回调，不传就没有那颗按钮 |

## 计数

副文案默认按 `folder.itemCount`（直属条目总数）显示「N 个项目」，为 0 显示「空文件夹」；传 `metaCount` 时用它覆盖计数。只挑一类文件的列表（背景选择弹窗只列图片）传该类的可见计数，文案才对得上实际展示。

## 坑

- 名称最多两行，超出**尾部省略**、hover 给全量（走 `FreeTruncatedText` 的 `ellipsis="end"`）：瓦片宽度会在静止状态下变，尾部省略按当下宽度现量，调小后不会涨成三、四行。
- hover 放大与「落点 / 搬家 / 拖拽态不额外放大」都由 `GridTile` 管，别在页面层再给图标加 transform。
- `progress` 由直接拖模式复用瓦片当进度条，不再弹盖住全屏的进度窗；弹窗模式下不传。
- 组件已 `memo`：回调需稳定引用，派生数组 / 对象需 `useMemo`，否则 memo 被新引用击穿。
