# FileTile

网格里的一条**文件**瓦片：图源居上、文件名与体积居中排在下方，可被拖拽移动。

## 职责边界

- 只渲染这一条文件的外观与交互；列表怎么分组、连选 / 多选判定归 `DirectoryGrid`。
- 图源口径：图片摆缩略图、视频摆中间一帧；摆缩略图时体积旁补一枚分类图标；取不到图源回落分类图标。
- 图源盒：图源统一放进 16:10 的盒子（外部模式摆播放器图标时是 96px 的方盒），圆角与 `overflow: hidden` 只挂在盒子上——hover 放大在盒内发生，长出去的部分被裁掉，不会压到瓦片背景或相邻格。
- 视频 / 图片 / Markdown（调用方传了 `onOpen`）整块可点，交给对应预览弹窗；文本类文件传了
  `onOpenInEditor` 时整块可点，交给 VSCode，并只在 hover 时补一句「点击通过 VSCode 打开」
  （`useHoverIntent` 到指到才挂 tip，瓦片多了不常驻几百套 Tooltip）；两者都没传的文件只展示。
  体积旁的播放器小图标单独走 `onOpenExternal`，绕开弹窗直接交外部应用。
- hover 浮出重命名 / 删除（图片另有「设为桌面墙纸」「设为网站背景」，图片 / 视频另有程序坞按钮），
  另有一颗「加入 / 移出待拖拽区」；同时盖一层暗色遮罩压住偏亮的缩略图；按钮与文字浮在遮罩上。
  批量状态（`hideActions`）下只留待拖拽那一颗——那时整块瓦片是选中的点击区，别的动作会误伤。
- 待拖拽那颗按条目状态换去向：`pending` 时是「从待拖拽区移出」并亮成强调色，否则是「加入待拖拽区」；
  点击把整张瓦片当 `sourceEl` 交给 `onTogglePending`，加入那一趟从瓦片原位飞进待拖拽区。
- 程序坞按钮按条目状态换去向：未收录「收起到程序坞」、已收录「从程序坞移除」；
  状态由 `docked` 传入，瓦片只负责转给按钮组，不自己判程序坞条目。

## Props 要点

| 分组 | 字段 | 口径 |
| --- | --- | --- |
| 选中态 | `dragging` / `pending` / `hideActions` / `tipOff` | 正在拖、已在待拖拽区、待拖拽模式只留待拖拽按钮、拖拽中不弹名称 tooltip |
| 待拖拽 | `onTogglePending` | 把这一条加入 / 移出待拖拽区；整张瓦片作为 `sourceEl` 交给回调，不传就没有那颗按钮 |
| 打开 | `onOpen` / `onOpenInEditor` / `onOpenExternal` | 整点开预览（视频 / 图片 / Markdown）；文本类文件整点交给 VSCode 并 hover 提示；小图标走外部播放器 |
| 条目动作 | `onEdit` / `onRequestDelete` / `onSetWallpaper` | 改名、删除、设墙纸（仅图片传） |
| 程序坞 | `docked` / `onMinimizeToDock` / `onRemoveFromDock` | 仅图片 / 视频传：已收录时按钮走移除，未收录时走收起；只有收起带 `sourceEl`（整张瓦片），用作飞入动画源 |
| 设置 | `videoApp` / `videoOpenMode` / `videoThumbStyle` | 外部模式下视频大图摆播放器图标还是帧 |

## 坑

- 名称最多两行，超出**尾部省略**、hover 给全量（走 `FreeTruncatedText` 的 `ellipsis="end"`，不自己写 `text-overflow`）。瓦片宽度会在静止状态下变（设置面板「瓦片宽度」），尾部省略按当下宽度现量，宽度调小后不会涨成三、四行。
- hover 时图源（缩略图 / 播放器图标 / 分类图标）在 16:10 图源盒内放大 6%，过渡 180ms，超出盒子的部分被裁掉（不压到瓦片背景与相邻格）；拖拽态与待拖拽态不放大。
- 指针停到视频瓦片上先预取文件头（`prefetchVideoHead`），点开首帧不必再等一次往返；预取失败不影响渲染。
- 缩略图档位由 `thumbSize` 传入（`thumbSizeFor(tileWidth)`）：小瓦片不按 512 取图。图源离屏 3 秒后由 `useThumbImage` 撤掉，滚过一遍大目录不把整份解码位图留在内存里（见 `docs/memory.md`）。
- 组件已 `memo` 包裹：传入的回调必须是稳定引用（hook 层 `useCallback`），数组 / 对象派生值要 `useMemo`，否则 memo 会被新引用击穿。
