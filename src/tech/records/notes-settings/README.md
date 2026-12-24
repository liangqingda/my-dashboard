# NotesSettings

解决方案、面试题和前沿动态页页面顶部的「列表设置」：一颗齿轮图标 + 就近弹层，
里面只有「外观」一组一行——视图形态（网格 / 表格）。
这三个页面的条目就是记录本身、分类已由文件夹承担，所以没有「分组展示」这一档。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`view` / `onViewChange`（偏好归页面） |
| 视图形态 | 分段按钮「网格 / 表格」，默认网格；网格走公共 `CollectionGrid`，目录层级见 `utils/section.ts` |
| 不分段 | 网格与表格都平铺：分类是文件夹（表格里是 `CollectionFolderRow` 行、网格里是瓦片），归档只换行尾 / 瓦片末行的「已掌握」徽标，不另起一段；「分类」列恒显示 |
| 偏好存放 | 形态走 `@/hooks/useNotesViewMode`，按页面保存 `view-mode`（默认网格）；`tech-solutions` / `tech-interviews` / `tech-frontier` 各存一份 |
| 字段外观 | 由公共 `ViewModeFields` 排（`FreePanelGroup`「外观」+ `FreePanelField`），与技术笔记、英语笔记、知识库同一套 |

树在 `utils/grid.ts`，由页面算好再传给表格 / 网格；不在这个组件里切段、排段序。

公共件里的分段按钮 `value` 只认字符串，`ViewModeFields` 已经把布尔分组转成 `'flat'` / `'grouped'`——
这三个页面不传 `grouped`，这一行就不会出现。
