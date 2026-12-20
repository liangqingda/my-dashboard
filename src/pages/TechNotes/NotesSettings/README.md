# NotesSettings

技术笔记页（`/tech/notes`，技术方案）header 的「列表设置」：一颗齿轮图标 + 就近弹层，
里面是「外观」一组两行——视图形态（网格 / 表格）与分组展示。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`view` / `onViewChange`、`grouped` / `onGroupedChange`（偏好都归页面） |
| 视图形态 | 分段按钮「网格 / 表格」，默认网格；网格走公共 `CollectionGrid`，树是「全部 → 分类组 → 分类 → 记录」，见页面 `utils/grid.ts` |
| 分组语义 | 打开后表格按分类切段（段头走 `GroupHeader`，整行可点折叠），段按组内最新更新时间倒序；清单没声明的分类与没有分类的记录照常参与时间比较、同刻再按清单顺序；分组时「分类」列整列收起；关掉回到平铺。网格（`CollectionGrid`）里按条目类型切成可折叠段「笔记 / 已掌握」，文件夹仍是分类入口、平铺在段之上，段头说明了类型、瓦片末行不再重复压「已掌握」徽标 |
| 偏好存放 | 分组走 `@/hooks/useGroupedPreference`，键 `GROUPED_STORAGE_KEY`（默认开启，显式关过才记住关）；形态走 `@/hooks/useNotesViewMode`，键 `VIEW_MODE_STORAGE_KEY`（默认网格） |
| 字段外观 | 两行都由公共 `ViewModeFields` 排（`FreePanelGroup`「外观」+ 两个 `FreePanelField`），与技术笔记、英语笔记、知识库同一套 |

分组怎么切、段按什么顺序排，都不在这个组件里：切段在 `utils/notes.ts` 的 `groupByCategory`，
树在 `utils/grid.ts`，由页面算好再传给表格 / 网格。

公共件里的分段按钮 `value` 只认字符串，`ViewModeFields` 已经把布尔分组转成 `'flat'` / `'grouped'`；
页面这边不要再各自转一次。
