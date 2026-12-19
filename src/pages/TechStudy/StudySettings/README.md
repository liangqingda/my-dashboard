# StudySettings

技术笔记页（`/tech/study`）header 的「列表设置」：一颗齿轮图标 + 就近弹层，
里面是「外观」一组两行——视图形态（网格 / 表格）与分组展示。
分组怎么切、段序怎么排、网格树怎么拼都不在这个组件里（见页面 `utils/groups.ts` / `utils/grid.ts`），
这里只排字段、只回调。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`view` / `onViewChange`、`grouped` / `onGroupedChange` |
| 视图形态 | 分段按钮「网格 / 表格」，默认网格；网格走公共 `CollectionGrid`，树是「全部 → 领域 → 目录 → … → 笔记」 |
| 分组展示 | 只作用于表格：分段按钮「平铺 / 分组」，分组是默认，表格一进来就按分类 + 目录层级切段（段头吸顶）；切到网格时整行收起（目录就是文件夹） |
| 分组口径 | 打开就是固定口径，没有依据 / 细分开关：一级段按分类（`study/` 的一级目录，序跟接口下的分类清单），再按 `study/<分类>/<目录>/…` 的层级往下分段；目录里有同名笔记（`study/database/表.md` 与 `study/database/表/`）时，这篇笔记并进同名子段 |
| 网格口径 | 与分组相反：`表.md` 是这一层的条目、`表/` 是点得进去的文件夹，两者并排；目录按名称排，条目保持表格当前的排序 |
| 分类列 | 分组时表格收起「分类」列：段头已经写着分类 / 目录名，行内再重复一遍只是白占宽度 |
| 段头 | 一律走 `@/components/panels/GroupHeader`，每深一层内缩一档（一级 30 / 二级 48 / 三级 66）；段内数据行再缩出箭头 + 间距（行首与段名对齐），一眼看出挂在哪一段下；每一层段头都各自可点展开 / 收起（「表」这一层与「数据库」互不影响），收起按 `@/hooks/useGroupCollapse` 的会话内集合，收起祖先时整棵子树都不铺 |
| 偏好存放 | 分组走 `@/hooks/useGroupedPreference`（`tech-study:grouped`，默认开，显式关过才记住关）；形态走 `@/hooks/useNotesViewMode`（`tech-study:view-mode`，默认网格） |
| 字段外观 | 两行都由公共 `ViewModeFields` 排，与方案页、英语笔记、知识库同一套 |

公共件里的分段按钮 `value` 只认字符串，布尔分组由 `ViewModeFields` 转成 `'grouped'` / `'flat'`；
页面这边不要再各自转一次。
