# NotesSettings

英语笔记页 header 的「列表设置」：一颗齿轮图标 + 就近弹层，里面目前只有「分组显示」一项。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`grouped` / `onGroupedChange`（偏好归页面） |
| 分组语义 | 打开后看板按分类成列、表格按分类切段，标熟归档的笔记自成一列 / 一段并固定排最后；关掉回到平列 / 平铺 |
| 偏好存放 | `hooks/useNotesGrouped.ts`，键 `GROUPED_STORAGE_KEY`（默认关闭） |
| 字段外观 | `FreePanelGroup` + `FreePanelField` + `Switch`，与文件页设置面板同一套；这里只回调，不改状态 |

分组怎么切、段 / 列按什么顺序排，都不在这个组件里：看板列在 `utils/notes.ts` 的 `groupNotesByCategory`，
表格分段在同文件的 `groupNoteRows`，都由页面状态 hook 算好再传下来。