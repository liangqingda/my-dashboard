# RecordsSettings

英语知识库页（`/english/knowledge-base`）header 的「列表设置」：一颗齿轮图标 + 就近弹层，
里面「外观」一组两行——视图形态（网格 / 表格）与分组展示。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`view` / `onViewChange`、`grouped` / `onGroupedChange`（偏好归页面） |
| 视图形态 | 分段按钮「网格 / 表格」，默认网格；网格走公共 `CollectionGrid`，树是「全部 → 分类 → 记录」，树在页面 `utils/grid.ts` |
| 分组展示 | 网格与表格同一套：都按学习状态切成可折叠段（学习中 / 熟悉 / 已掌握，段头走公共 `GroupHeader`、默认吸顶、可折叠）；分类是文件夹（表格里是 `CollectionFolderRow` 行、网格里是瓦片），顺序跟分类下拉同一份口径，平铺在段之上 |
| 齿轮「已设置」态 | 认分组：`grouped` 为真就亮（网格、表格两边都生效） |
| 偏好存放 | 形态走 `@/hooks/useNotesViewMode`（`english-knowledge-base:view-mode`，默认网格）；分组走 `@/hooks/useGroupedPreference`（`english-knowledge-base:grouped`，默认开启，显式关过才记住关） |
| 字段外观 | 由公共 `ViewModeFields` 排，与技术方案、技术笔记、英语笔记同一套 |

分段与网格共用页面 `utils/groups.ts` 的 `groupRecordsByCategory`（分类顺序、空分类不产生段/文件夹），
瓦片上的状态徽标在 `index.tsx`；这个组件只排字段、只把切换回传给页面。
