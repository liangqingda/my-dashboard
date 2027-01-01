# FilesTable

目录**表格视图**：一行一个条目，三列「名称 / 类别 / 操作」，所有条目按修改时间新的在前。

## 职责边界

- 表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，这里只管列宽与单元格内容。
- 行可拖拽（应用除外，移动 `.app` 会破坏系统登记）；文件夹行是放置目标。
- **有打开去处的条目整行可点**：行内边距、类别格、操作列空白处点下去都算整行，不会出现「只有名称那一截能点」。打开去处与名称单元格共用 `../utils/entry-open` 的一份判定（文件夹进层、应用拉起、图片 / 视频 / Markdown 进预览、文本进 VSCode）；没有打开去处的文件（压缩包、PDF 这类）不给整行热区，光标也不变手型。操作列每颗按钮各自 `stopPropagation`，⌘ / Shift / 待拖拽区的意图在行的捕获阶段先被拦下，整行点击不会把「攒批」误当成「打开」。
- **操作列的按钮与网格瓦片是同一份判定**：本行只把 `entry` 和回调交给 `EntryTileActions`，
  「图片 / 视频才有置物架、系统应用整列留空」都由它按条目派生（规则表见该组件 `README.md`），
  这里不再自己判 `category` / `system`——两边各判一遍就会漂（表格漏过置物架、系统应用多过一颗卸载）。
  新增按钮只加在 `EntryTileActions` 一处，两种视图自动一致（入口形态仍可不同：瓦片 hover 浮出、表格行常态可见）。
- 待拖拽那颗同口径：`onTogglePending` 把整行交出去，加入时的起点就是这一行；`pendingActive` 时只留这一颗，
  与网格一致。
- 视频「用 xx 打开」也是操作列里的一颗（`VideoOpenButton`，图标是播放器自己）：动作都在同一组里，
  不存在「这一颗跑到名称旁边去」的落位差异。文件夹行另有「用 VSCode 打开」「在访达中打开」，
  同样由 `EntryTileActions` 派生，与网格瓦片那两颗同一个出口。
- 系统自带应用 `EntryTileActions` 直接 `return null`，操作列只剩空的 `ActionGroup`——与网格同一出口。
- 分组模式按类型切段，段的先后按各段内最新修改时间倒序，段标题整行可点折叠；行内垂直居中、水平靠左。

## 数据与事件口径

- `rows` 是筛好的合并行（`toFilesRows` 产出），顺序按修改时间倒序；网格视图吃的是同一条序列（`rows`），两处共用一个顺序。
- 类别列：文件夹 / 应用沿用类型名，文件落到细分分类（`categoryLabel`）。
- 落点与多选口径与网格一致：`onDropFolder` / `onDropBlank`、`onTogglePending` / `onSelectRange`；两套视图共用同一份 `selectOrder`。
- 落点禁用也同口径：`dropBlockedPath` 命中那一行压暗 + 虚线内框，类别列换「在待拖拽区里，不能放」。分组模式没有类别列，只剩行上的压暗与虚线。
- 置物架也吃网格那两份入参：`shelvedMediaPaths` 判这条是否已在架里，`onMinimizeFileToShelf` / `onRemoveFileFromShelf` 决定那颗按钮的去向。

## 坑

- 表格行不照抄整行做拖拽影像（`position: absolute` 对 `<tr>` 不生效），行对象走 `cloneFlightBody` 造块壳；细节见 `PendingFly`。
- 传给行 / 单元格的回调若每次新建，memo 会被击穿；hook 层返回值用 `useCallback`，派生数组用 `useMemo`。
