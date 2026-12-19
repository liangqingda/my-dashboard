# NotesSettings

公考页（`/gov-job/notes`）header 的「列表设置」：一颗齿轮图标 + 就近弹层，里面只有「外观」一组一行——视图形态。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`view` / `onViewChange`（偏好归页面） |
| 视图形态 | 分段按钮「看板 / 表格 / 网格」，默认看板；网格走公共 `CollectionGrid`，树是「全部 → 分类 → 条目」，见页面 `utils/grid.ts` |
| 为什么没有「分组」 | 看板本来就按科目分列、表格不切段，分类条件在标题栏的筛选面板里；这一页没有「分段」这回事 |
| 偏好存放 | `@/hooks/useNotesViewMode`，键 `VIEW_MODE_STORAGE_KEY`（`gov-job-notes:view-mode`，默认看板） |
| 字段外观 | 由公共 `ViewModeFields` 排，与英语笔记、技术方案、技术笔记、知识库同一套 |

文件夹顺序、空分类不产生文件夹、瓦片上的类型徽标，都在页面 `utils/grid.ts` 与 `index.tsx` 里；
这个组件只排字段、只把切换回传给页面。
