# StudySettings

技术笔记页（`/tech/study`）header 的「列表设置」：一颗齿轮图标 + 就近弹层。
分组怎么切、段序怎么排都不在这个组件里（见页面 `utils/groups.ts`），这里只排字段、只回调。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`grouped` / `onGroupedChange`、`basis` / `onBasisChange`、`nested` / `onNestedChange` |
| 分组展示 | 分段按钮「平铺 / 分组」；平铺是默认，与改动前一样按排序铺一行一篇 |
| 分组依据 | 只在分组展示打开后出现：`分类`（默认）/ `更新时间`（按月切段，新的月份在前，读不出时间收成「时间未知」段排最后） |
| 嵌套层级 | 只在「分组 + 按分类」时出现，默认打开：按 `study/<分类>/<目录>/…` 的层级再往下分段；目录里有同名笔记（`study/database/表.md` 与 `study/database/表/`）时，这篇笔记并进同名子段；关掉就退回一级分类段 |
| 用什么分组时收起分类列 | 按分类分组（含嵌套）时表格收起「分类」列：段头已经写着分类 / 目录名，行内再重复一遍只是白占宽度；按更新时间分组时分类列照旧 |
| 段头 | 一律走 `@/components/panels/GroupHeader`，每深一层内缩一档（一级 30 / 二级 48 / 三级 66）；段内数据行再缩出箭头 + 间距（行首与段名对齐），一眼看出挂在哪一段下；每一层段头都各自可点展开 / 收起（「表」这一层与「数据库」互不影响），收起按 `@/hooks/useGroupCollapse` 的会话内集合，收起祖先时整棵子树都不铺 |
| 偏好存放 | `hooks/useStudyGrouping.ts`：`tech-study:grouped`（默认关）、`tech-study:group-basis`（默认 `category`）、`tech-study:group-nested`（默认开，只有明确存 `'0'` 才算关） |
| 字段外观 | `FreePanelGroup` + `FreePanelField`，「分组展示 / 分组依据」用分段按钮，「嵌套层级」用一行开关，与方案页、文件页设置面板同一个口径 |

分段按钮的 `value` 只认字符串：`grouped` 进出要转成 `'grouped'` / `'flat'`，否则选中态对不上。
