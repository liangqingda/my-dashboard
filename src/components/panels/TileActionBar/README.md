# TileActionBar

（公共组件：瓦片 hover 浮出的那组图标按钮压的底片，全站唯一一份配方）

文件页的文件夹 / 文件 / 应用三种瓦片（`pages/Files/EntryTileActions`）与笔记网格的条目
（`components/panels/CollectionGrid` 里的程序坞 + 复制，走 `NoteRowActions`）共用它。
**底片外观、内缩、折行与裸排只在这里定义**，页面不许再抄一份 `--app-glass-chip-media` 的配方。

## 锁了什么

| 项 | 约定 |
| --- | --- |
| 底片 | 半透明深底 `--app-glass-chip-media` + 顶部一道极淡高光 + `--app-glass-edge` 描边 + 很薄一层阴影；**不挂 `backdrop-filter`**（逐条渲染，几百片就是几百层合成层，见 `docs/memory.md`） |
| 排布 | `gap: 2px`、`padding: 2px`、圆角 8px、最多占瓦片宽度减 8px，放不下按 `flex-wrap` 折行；靠右下对齐 |
| 层级 | `position: absolute` + `z-index: 2`：浮在瓦片内容上，不吃瓦片本体的点击 |
| 显隐 | 不自己设 `opacity`：归瓦片外壳 `GridTile` 的操作层统一管 |
| 属性 | 带 `data-tile-actions="true"`：文件页「点瓦片不打开」的判定、飞入程序坞 / 待拖拽区时裁掉操作条都认它 |

## 不锁什么

**贴哪一角归调用方**（与 `GridTile`「操作组的定位归操作组自己」同一口径）：本组件不提供 corner 参数，
调用方在自己的 `index.scss` 里给 `top` / `right`（内缩 4px）——文件页瓦片与笔记网格的悬停操作都贴右上。
图源上不再压任何角标（状态改成末行文字），右上角只归这一条操作条。

## Props（`types.ts`）

| prop | 作用 |
| --- | --- |
| `children` | 这一组按钮（文件页是 `FreeIconAction` 那一组，笔记网格是 `NoteRowActions`；压深底时传 `tipDark`） |
| `bare` | 表格行内的裸排：去掉底片、描边、阴影、圆角、折行与 `max-width`，只留 6px 间距 |
| `className` | 只补这一组贴哪一角（`top` / `left` / `right`），不改底片 |

## 坑

- **图标要浅**：底片是深色，按钮传 `tipDark`（`FreeIconAction` / `CopyIconButton` 都有这一档），
  否则普通自适应色糊进底片里。
- `bare` 形态下不要传 `tipDark`：表格行内没有深底，浅图标会白得看不见。
- 别在调用方重写底片（背景 / 描边 / 圆角 / 阴影 / 折行）：底片改一处就全站生效，
  文件页的操作条 README 只讲「哪几颗按钮」，外观指向本组件。
