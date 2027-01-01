# 笔记操作组（`NoteRowActions`）

笔记上的一组图标按钮：**加入 / 移出置物架** + **复制** + **隔空投送**。技术方案 / 英语笔记的表格行、
英语笔记的看板行与四个笔记页的网格条目共用这一份，外观、图标、文案与冒泡口径只维护一处
（英语知识库的记录表格行只有复制那一颗，走的是 `CopyIconButton`）。

三颗各自按「给不给」出现：表格行与看板行前两颗都给，网格条目按这一页的能力给；
隔空投送只有「这一条本身是一份本地文件」才给。一颗都没给时组件返回 `null`，
不在宿主里留一个空壳把外层间距撑出来。

| 项 | 约定 |
| --- | --- |
| 置物架按钮 | 传 `onToggleShelf` 才画。`shelved` 决定去向：未收录是 `IconWindowMinimize`「加入置物架」，已收录是 `IconWindowOff`「从置物架移除」并取 `tone="ok"` 标记绿；与预览弹窗 header 同一套图标、文案与颜色口径 |
| 复制按钮 | 传 `relativePath` 才画。走 `CopyIconButton`，复制的那段原文由调用方给（笔记相对路径、记录 ID 都在用）；`copyLabel` 换文案，默认「复制相对路径」 |
| 隔空投送按钮 | 传 `airdrop` **且** `canAirDrop()` 为真才画（排在复制之后）。走 `AirDropButton`，投的正是 `airdrop` 这一份：笔记页给 `{ source, name }`（仓库键 + 仓库内相对路径），由中间件解析成绝对路径 |
| 有没有可投的 | 只投本地文件：文件夹、应用、`learning-records/*.json` 里的记录集都不传 `airdrop`。非 macOS / 纯静态托管时这一颗自己先收掉，结果与「一颗都没给」同一条路径（不留孤线、不留空壳） |
| 冒泡 | 每颗按钮都先 `stopPropagation()`：宿主行 / 整张瓦片本身就是打开入口，点操作不该顺带开窗 |
| 飞入起点 | 置物架按钮点击时把 `event.currentTarget` 交给 `onToggleShelf`，作为条目飞入置物架的动画起点 |
| 尺寸 | `iconSize` 按宿主给（看板行 14、表格行 15、笔记网格瓦片 16）；`size` 固定 `sm` |
| `tipDark` | 压在瓦片操作条的深底片上时传：几颗一起换浅图标（透传 `FreeIconAction` / `CopyIconButton` / `AirDropButton` 的 `tipDark`） |
| `bare` | 表格形态：组内间距取 6px（贴 `FreeTable.ActionGroup` 的节奏）；看板行与瓦片不传，组内 2px 贴紧 |

## 什么时候用它

笔记 / 记录类列表的行尾（表格行、看板行）与笔记网格的条目操作条（放进公共 `TileActionBar`，
定位归宿主：表格操作列、瓦片右上角）。**收架判定与加入动作在 `@/shelf/hooks/useNoteShelf`（笔记）与
`@/shelf/hooks/useRecordShelf`（按记录 ID 认身份的记录）**，本组件只画按钮；
不要在页面里另写一套「在不在架里」的判断或图标切换。「这一条是哪一份文件」也归页面给
（英语笔记 `note.name`、学习页 `record.path`、技术记录 `record.note`、公考 `item.name`）。
