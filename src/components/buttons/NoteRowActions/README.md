# 笔记行尾操作组（`NoteRowActions`）

笔记列表行尾的两颗图标按钮：**加入 / 移出程序坞** + **复制相对路径**。表格行与看板行共用这一份，
英语笔记、技术笔记两页都从这里取，外观、图标、文案与冒泡口径只维护一处。

| 项 | 约定 |
| --- | --- |
| 程序坞按钮 | `docked` 决定去向：未收录是 `IconWindowMinimize`「加入程序坞」，已收录是 `IconWindowOff`「从程序坞移除」并取 `tone="ok"` 标记绿；与预览弹窗 header 同一套图标、文案与颜色口径 |
| 复制按钮 | 走 `CopyIconButton`，复制 `relativePath`，成功反馈与失败提示都在它那里 |
| 冒泡 | 两颗按钮都先 `stopPropagation()`：宿主行本身就是打开预览的入口，点操作不该顺带开窗 |
| 飞入起点 | 程序坞按钮点击时把 `event.currentTarget` 交给 `onToggleDock`，作为条目飞入程序坞的动画起点 |
| 尺寸 | `iconSize` 按宿主行给（看板行 14、表格行 15）；`size` 固定 `sm` |
| `bare` | 表格形态：去掉自身 flex 壳的间距，按钮间距交给外层 `FreeTable.ActionGroup`；看板行不传，组内 6px 间距留在本组件 |

## 什么时候用它

笔记类列表（表格行 / 看板行）的最后一列 / 行尾。**收坞判定与加入动作在 `@/dock/hooks/useNoteDock`**，
本组件只画按钮；不要在页面里另写一套「在不在坞里」的判断或图标切换。