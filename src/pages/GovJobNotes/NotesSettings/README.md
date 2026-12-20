# NotesSettings

公考页（`/gov-job/notes`）header 的「列表设置」：一颗齿轮图标 + 就近弹层，里面是「外观」一组——
视图形态一行，网格形态下再多一行分组展示。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`view` / `onViewChange`、`grouped` / `onGroupedChange`（偏好归页面） |
| 视图形态 | 分段按钮「看板 / 表格 / 网格」，默认看板；网格走公共 `CollectionGrid`，树是「全部 → 分类 → 条目」，见页面 `utils/grid.ts` |
| 分组展示 | 只在网格形态下露出：打开后按条目类型切成可折叠段（知识点 / 错题 / 练习记录），段序按段内最新更新倒序，分类仍是文件夹、平铺在段之上。看板按科目分列、表格平铺且带类型列，这两档没有分段这回事，字段不渲染 |
| 齿轮「已设置」态 | `grouped && view === 'grid'`：分组只在网格里生效，别的形态不亮 |
| 偏好存放 | 形态走 `@/hooks/useNotesViewMode`（`gov-job-notes:view-mode`，默认看板）；分组走 `@/hooks/useGroupedPreference`（`gov-job-notes:grouped`，默认开启，显式关过才记住关） |
| 字段外观 | 由公共 `ViewModeFields` 排，与英语笔记、技术方案、技术笔记、知识库同一套；`grouped` 不传即不渲染那一行 |

文件夹顺序、空分类不产生文件夹、瓦片上的类型徽标，都在页面 `utils/grid.ts` 与 `index.tsx` 里；
这个组件只排字段、只把切换回传给页面。
