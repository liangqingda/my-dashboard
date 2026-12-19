# StudySettings

技术笔记页（`/tech/study`）header 的「列表设置」：一颗齿轮图标 + 就近弹层。
分组怎么切、段序怎么排都不在这个组件里（见页面 `utils/groups.ts`），这里只排字段、只回调。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`grouped` / `onGroupedChange` |
| 分组展示 | 唯一一档偏好，分段按钮「平铺 / 分组」；平铺是默认，按当前排序铺一行一篇 |
| 分组口径 | 打开就是固定口径，没有依据 / 细分开关：一级段按分类（`study/` 的一级目录，序跟接口下的分类清单），再按 `study/<分类>/<目录>/…` 的层级往下分段；目录里有同名笔记（`study/database/表.md` 与 `study/database/表/`）时，这篇笔记并进同名子段 |
| 分类列 | 分组时表格收起「分类」列：段头已经写着分类 / 目录名，行内再重复一遍只是白占宽度 |
| 段头 | 一律走 `@/components/panels/GroupHeader`，每深一层内缩一档（一级 30 / 二级 48 / 三级 66）；段内数据行再缩出箭头 + 间距（行首与段名对齐），一眼看出挂在哪一段下；每一层段头都各自可点展开 / 收起（「表」这一层与「数据库」互不影响），收起按 `@/hooks/useGroupCollapse` 的会话内集合，收起祖先时整棵子树都不铺 |
| 偏好存放 | `hooks/useStudyGrouping.ts`：只有 `tech-study:grouped`（默认关、缺省即平铺） |
| 字段外观 | `FreePanelGroup` + `FreePanelField`，分段按钮与方案页、文件页设置面板同一个口径 |

分段按钮的 `value` 只认字符串：`grouped` 进出要转成 `'grouped'` / `'flat'`，否则选中态对不上。
