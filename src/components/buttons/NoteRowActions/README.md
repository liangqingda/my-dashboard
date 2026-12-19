# 笔记操作组（`NoteRowActions`）

笔记上的一组图标按钮：**加入 / 移出程序坞** + **复制**。技术方案 / 英语笔记的表格行、英语笔记的看板行
与四个笔记页的网格条目共用这一份，外观、图标、文案与冒泡口径只维护一处
（英语知识库的记录表格行只有复制那一颗，走的是 `CopyIconButton`）。

两颗各自按「给不给」出现：表格行与看板行两颗都给，网格条目按这一页的能力给。
两颗都不给时组件返回 `null`，不在宿主里留一个空壳把外层间距撑出来。

| 项 | 约定 |
| --- | --- |
| 程序坞按钮 | 传 `onToggleDock` 才画。`docked` 决定去向：未收录是 `IconWindowMinimize`「加入程序坞」，已收录是 `IconWindowOff`「从程序坞移除」并取 `tone="ok"` 标记绿；与预览弹窗 header 同一套图标、文案与颜色口径 |
| 复制按钮 | 传 `relativePath` 才画。走 `CopyIconButton`，复制的那段原文由调用方给（笔记相对路径、记录 ID 都在用）；`copyLabel` 换文案，默认「复制相对路径」 |
| 冒泡 | 两颗按钮都先 `stopPropagation()`：宿主行 / 整张瓦片本身就是打开入口，点操作不该顺带开窗 |
| 飞入起点 | 程序坞按钮点击时把 `event.currentTarget` 交给 `onToggleDock`，作为条目飞入程序坞的动画起点 |
| 尺寸 | `iconSize` 按宿主给（看板行 14、表格行 15、笔记网格瓦片 16）；`size` 固定 `sm` |
| `tipDark` | 压在瓦片操作条的深底片上时传：两颗一起换浅图标（透传 `FreeIconAction` / `CopyIconButton` 的 `tipDark`） |
| `bare` | 表格形态：组内间距取 6px（贴 `FreeTable.ActionGroup` 的节奏）；看板行与瓦片不传，组内 2px 贴紧 |

## 什么时候用它

笔记 / 记录类列表的行尾（表格行、看板行）与笔记网格的条目操作条（放进公共 `TileActionBar`，
定位归宿主：表格操作列、瓦片右上角）。**收坞判定与加入动作在 `@/dock/hooks/useNoteDock`（笔记）与
`@/dock/hooks/useRecordDock`（按记录 ID 认身份的记录）**，本组件只画按钮；
不要在页面里另写一套「在不在坞里」的判断或图标切换。
