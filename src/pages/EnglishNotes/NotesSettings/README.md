# NotesSettings

英语笔记页 header 的「列表设置」：一颗齿轮图标 + 就近弹层，里面目前只有「分组展示」一项。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`grouped` / `onGroupedChange`（偏好归页面） |
| 分组语义 | 打开后看板按分类成列（列序跟分类清单）、表格按分类切段（段头走 `GroupHeader`，整行可点折叠），表格分段跟随当前表头排序（默认按组内最新更新时间倒序），归档的笔记自成一列 / 一段并固定排最后；表格分组时「分类」列整列收起；关掉回到平列 / 平铺 |
| 偏好存放 | `hooks/useNotesGrouped.ts`，键 `GROUPED_STORAGE_KEY`（默认关闭） |
| 字段外观 | `FreePanelGroup` + `FreePanelField` 装壳，「分组展示」用分段按钮的两档（平铺 / 分组），与文件页设置面板同一个口径 |

分组怎么切、段 / 列按什么顺序排，都不在这个组件里：看板列在 `utils/notes.ts` 的 `groupNotesByCategory`，
表格分段在同文件的 `groupNoteRows`，都由页面状态 hook 算好再传下来；段头折叠集合也在页面状态 hook
（`@/hooks/useGroupCollapse`），收起的段不参与翻篇。

分段按钮的 `value` 只认字符串：`grouped` 进出要转成 `'on'` / `'off'`，否则选中态对不上。