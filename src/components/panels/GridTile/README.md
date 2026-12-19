# GridTile

（公共组件：网格里的一格——文件夹 / 文件 / 应用 / 笔记条目共用）

外壳负责版式与交互态；图源、文案、操作组、玻璃层、进度条都由调用方给。
文件页的三种瓦片（文件夹 / 文件 / 应用）与笔记页 `CollectionGrid` 的两种瓦片都走这一份，
新页面要「像访达那样一格」直接用它，**不要**再复制 16:10、圆角、hover 放大这套样式。

## 职责边界

- **只管一格长什么样**：`fill`（16:10 图源盒）、`square`（96 正方）、`compact`（随图标尺寸）、
  `none`（不套盒子，应用图标这类）四种图源形态；名称两行（`compact` 档可放到四行）；
  末行一段补充信息 + 可选的一枚状态徽标。
- **交互态是入参**：拖拽中、拖拽落点、禁止落点、正在搬家、在待拖拽区里，由调用方按状态传 `state`，
  样式映射只在这里改一次。
- **不碰业务**：不判断文件类型、不拼体积 / 时间、不决定能不能拖；`onOpen` 不给就是不可点的展示格。
- **操作组不在这里排**：`actions` 是插槽，按钮组自己的定位归它自己（文件页 `EntryTileActions` 与
  笔记网格的程序坞 + 复制都贴右上）；两边共用的底片与折行走公共 `TileActionBar`，不各抄一份；
  外壳只负责「hover / 键盘聚焦才显、不 hover 不吃指针」。图源上不再压任何角标，两个角都清空。
  聚焦那一档只认 `:focus-visible`（`.wrapper:has(:focus-visible)`），不认 `:focus-within`。
- **玻璃层同理**：`overlay` 传 `TileVeil`，外壳只挂 hover 显隐。

## Props（`types.ts`）

| prop | 作用 |
| --- | --- |
| `label` / `labelLines` / `tipOff` | 名称与行数（默认 2）；`tipOff` 关掉截断后的全文提示 |
| `media` / `mediaBox` | 图源与盒子形态（`fill` / `square` / `compact` / `none`） |
| `meta` / `metaTone` | 名称下一行补充信息；文件夹计数用 `accent` |
| `tag` | 末行的状态徽标（已归档 / 已掌握 / 学习中 这类），排在 `meta` 之后、中间隔一条 `TileMetaDivider`；传 `{ label, color }`，外壳统一渲染成 `xs` light `Badge` |
| `overlay` / `hint` / `footer` / `actions` | 玻璃层、落点提示、下沿进度条、hover 操作组 |
| `onOpen` / `ariaLabel` / `disabled` | 整格打开动作；不给就是展示格 |
| `buttonRef` / `buttonProps` | 打开按钮的 ref（Tooltip 目标）与额外事件（悬停意图） |
| `containerProps` | 外层属性：拖拽事件、`data-*`、`onMouseEnter` |
| `state` | `dragging` / `dropActive` / `dropBlocked` / `moving` / `pending` |

## 坑

- 名称与补充信息都走 `FreeTruncatedText`，别在样式里自己写 `text-overflow`（结构检查会拦）。
- 图源盒的 `overflow: hidden` 与圆角只在这里切一次：hover 放大要留在盒内，别再给图源单独收圆角。
- 操作组层不 hover 时 `pointer-events: none`，否则透明层会压住整格的点击；
  操作组自己的 `opacity` 不要再设成 0，显隐已由外壳那一层管。
- **显隐别写成 `:focus-within`**：鼠标点完操作条里的一颗按钮，焦点会留在那颗上（Chrome / Edge 会），
  `:focus-within` 于是让整条操作条在指针移开后仍亮着，看起来像卡住；键盘进格用 `:focus-visible` 才分辨得出来。
  这条只管显隐，可聚焦性与 `Tab` 序列不受影响。
- 拖拽态走内阴影而不是 `outline`：`outline` 不随圆角裁切，圆角处会断线。
