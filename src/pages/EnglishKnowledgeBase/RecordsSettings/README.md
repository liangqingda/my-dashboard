# RecordsSettings

英语知识库页（`/english/knowledge-base`）header 的「列表设置」：一颗齿轮图标 + 就近弹层，
里面「外观」一组两行——视图形态（网格 / 表格）与分组展示。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`view` / `onViewChange`、`grouped` / `onGroupedChange`（偏好归页面） |
| 视图形态 | 分段按钮「网格 / 表格」，默认网格；网格走公共 `CollectionGrid`，树是「全部 → 分类 → 记录」，树在页面 `utils/grid.ts` |
| 分组展示 | 只作用在表格：打开后按分类切段（段头走公共 `GroupHeader`、默认吸顶、可折叠），分类顺序跟分类下拉同一份口径；切到网格时这一行自动收起 |
| 齿轮「已设置」态 | 只认会改变表格外观的分组：`grouped && view !== 'grid'`，网格里不亮 |
| 偏好存放 | 形态走 `@/hooks/useNotesViewMode`（`english-knowledge-base:view-mode`，默认网格）；分组走 `@/hooks/useGroupedPreference`（`english-knowledge-base:grouped`，默认开启，显式关过才记住关） |
| 字段外观 | 由公共 `ViewModeFields` 排，与技术方案、技术笔记、英语笔记同一套 |

分段与网格共用页面 `utils/groups.ts` 的 `groupRecordsByCategory`（分类顺序、空分类不产生段/文件夹），
瓦片上的状态徽标在 `index.tsx`；这个组件只排字段、只把切换回传给页面。
