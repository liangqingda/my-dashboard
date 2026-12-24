# NotesSettings

英语笔记页 header 的「列表设置」：一颗齿轮图标 + 就近弹层，
里面是「外观」一组两行——视图形态（看板 / 表格 / 网格）与分组展示。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`view` / `onViewChange`、`grouped` / `onGroupedChange`（偏好都归页面） |
| 视图形态 | 分段按钮「网格 / 看板 / 表格」，默认网格；网格走公共 `CollectionGrid`，树是「全部 → 可见列 → 笔记」，空列不产生文件夹 |
| 分组语义 | 打开后看板按分类成列（列序跟分类清单）；网格与表格同一套：分类是文件夹（表格里是 `CollectionFolderRow` 行、网格里是瓦片），条目再按类型切成可折叠段「Markdown / 已归档」（段头走 `GroupHeader`，整行可点折叠，段按段内最新更新倒序）；表格分组时「分类」列整列收起，段头说明了类型、行 / 瓦片末行不再重复压「已归档」徽标 |
| 偏好存放 | 分组走 `@/hooks/useGroupedPreference`，键 `GROUPED_STORAGE_KEY`（默认开启，显式关过才记住关）；形态走 `@/hooks/useNotesViewMode`，键 `VIEW_MODE_STORAGE_KEY`（默认网格） |
| 字段外观 | 两行都由公共 `ViewModeFields` 排（`FreePanelGroup`「外观」+ 两个 `FreePanelField`），与技术方案、技术笔记、知识库同一套 |

分组怎么切、段 / 列按什么顺序排，都不在这个组件里：看板列在 `utils/notes.ts` 的 `groupNotesByCategory`，
表格分段走 `@/utils/grouped-rows` 的 `groupRowsByTag`（类型由同文件的 `rowTag` 判），
网格树在 `utils/grid.ts`，都由页面状态 hook 算好再传下来；
段头折叠集合也在页面状态 hook（`@/hooks/useGroupCollapse`），收起的段不参与翻篇。

公共件里的分段按钮 `value` 只认字符串，`ViewModeFields` 已经把布尔分组转成 `'flat'` / `'grouped'`；
页面这边不要再各自转一次。
