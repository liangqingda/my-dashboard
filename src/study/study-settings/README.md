# StudySettings

技术笔记与语法讲解页 header 的「列表设置」：一颗齿轮图标 + 就近弹层，
里面是「外观」一组两行——视图形态（网格 / 表格）与分组展示，加「排序」一组的列表顺序分段按钮。
分组怎么切、段序怎么排、网格树怎么拼都不在这个组件里（见 `@/utils/grouped-rows` 与页面 `utils/study.ts` / `utils/grid.ts`），
这里只排字段、只回调。

| 项 | 说明 |
| --- | --- |
| 入参 | `opened` / `onOpenChange`（开合归页面）、`view` / `onViewChange`、`grouped` / `onGroupedChange`、`listSort` / `onListSortChange` |
| 视图形态 | 分段按钮「网格 / 表格」，默认网格；网格走公共 `CollectionGrid`，树是「全部 → 领域 → 目录 → … → 笔记」 |
| 分组展示 | 网格与表格都生效，分段按钮「平铺 / 分组」，分组是默认：两档都切成「文件夹」「Markdown」两段——文件夹（领域 / 目录）在上面，这一层的笔记都落在「Markdown」里，目录篇压「目录」徽标并排在这一段第一位；段头吸顶、可折叠 |
| 层级口径 | 领域与目录是文件夹（表格里是 `CollectionFolderRow` 行、网格里是瓦片），两档都逐层点进去；`study/database/表.md` 是这一层的条目、`表/` 是点得进去的文件夹，两者并排，不再并进同名段；文件夹与条目的先后由「列表顺序」决定（见下一行） |
| 排序 | 「排序」组一行「列表顺序」，与「分组展示」同一档分段按钮，两档：「更新时间」（默认，方向固定新的在前，表头不提供点击换序）与「目录顺序」；目录顺序按这一层 `目录.md` 里链接的先后排（索引 `orders`），目录篇没列到的文件夹回落更新时间倒序、没列到的笔记沿用当前排序；网格文件夹顺序、表格行顺序与预览翻篇读同一档 |
| 分类列 | 分组时表格收起「分类」列：领域 / 目录已由文件夹承担，段头又写着条目类型，行内再重复一遍只是白占宽度 |
| 段头 | 一律走 `@/components/panels/GroupHeader`，每深一层内缩一档（一级 30 / 二级 48 / 三级 66）；段内数据行再缩出箭头 + 间距（行首与段名对齐），一眼看出挂在哪一段下；每一层段头都各自可点展开 / 收起（「表」这一层与「数据库」互不影响），收起按 `@/hooks/useGroupCollapse` 的会话内集合，收起祖先时整棵子树都不铺 |
| 偏好存放 | 按来源使用 `tech-study` 或 `english-grammar` 前缀。分组走 `@/hooks/useGroupedPreference`（`<前缀>:grouped`，默认开，显式关过才记住关）；形态走 `@/hooks/useNotesViewMode`（`<前缀>:view-mode`，默认网格）；列表顺序走页面自己的 `useStoredState`（`<前缀>:sort`，默认「更新时间 · 新在前」，编解码 `STUDY_LIST_SORT_CODEC`） |
| 字段外观 | 两行都由公共 `ViewModeFields` 排，与方案页、英语笔记、知识库同一套 |

列表顺序用 `SegmentedControl`（与 `ViewModeFields` 里「分组展示」同一档：`size="xs"`、`fullWidth`），不用下拉；
公共件里的分段按钮 `value` 只认字符串，布尔分组由 `ViewModeFields` 转成 `'grouped'` / `'flat'`；
页面这边不要再各自转一次。
