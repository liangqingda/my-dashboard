# TableNameCell

表格名称单元格：类型图标 + 名称；文件夹整块可点进入下一层，应用名称可点交给系统打开，
视频 / 图片 / Markdown 名称可点打开对应预览弹窗，文本类文件（`editorOpenable`）名称可点交给 VSCode、
hover 时提示「点击通过 VSCode 打开」，其余文件只展示文字。整行热区在 `FilesTable` 的行上，
与这里同一份判定：点行内任意位置等同于点名称。


## 职责边界

- 图标回落口径与网格瓦片一致：应用走真实图标，取不到时回落通用图标。
- 名称省略走 `FreeTruncatedText`，不自己写 `text-overflow: ellipsis`。
- 每一档根节点都带 `data-shelf-source`：表格行是 `<tr>`，直接拷成飞入浮块会散架，
  `EntryTileActions` 的「加入置物架」拿这一块当飞行起点（网格那边拿整张瓦片）。

## 坑

- 打开分流口径只有一份：`../utils/entry-open`（网格瓦片、表格行、本单元格都从那里取）；
  新增可预览类型改那一处，三边自动一致。文本类文件的 VSCode 入口按列表摘要的
  `editorOpenable` 判，不在这里维护第二份扩展名表。
- 名称按钮点下去先 `stopPropagation`：整行那份 `onClick` 也绑着同一个打开动作，不拦会开两次。
- 名称行的 Tooltip 只在被指到时挂（`useHoverIntent`），表格几百行不各常驻一个浮动定位实例。
- 加载中的文件夹名称后挂进度（`loading`），整行暂不可点。
