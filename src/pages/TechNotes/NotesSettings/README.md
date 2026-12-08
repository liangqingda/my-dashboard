# NotesSettings

技术笔记页 header 的「列表设置」：一颗齿轮图标 + 就近弹层，里面目前只有「分组展示」一项。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`grouped` / `onGroupedChange`（偏好归页面） |
| 分组语义 | 打开后表格按分类切段（段头走 `GroupHeader`，整行可点折叠），段序跟索引里的分类清单；清单没声明的分类与没有分类的记录排在清单之后；分组时「分类」列整列收起；关掉回到平铺 |
| 偏好存放 | `hooks/useNotesGrouped.ts`，键 `GROUPED_STORAGE_KEY`（默认关闭） |
| 字段外观 | `FreePanelGroup` + `FreePanelField` 装壳，「分组展示」用分段按钮的两档（平铺 / 分组），与英语笔记页、文件页设置面板同一个口径 |

分组怎么切、段按什么顺序排，都不在这个组件里：切段在 `utils/notes.ts` 的 `groupByCategory`，
由页面算好再传给表格。

分段按钮的 `value` 只认字符串：`grouped` 进出要转成 `'on'` / `'off'`，否则选中态对不上。