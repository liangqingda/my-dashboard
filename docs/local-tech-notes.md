# 技术笔记索引和归档

跨仓库写入流程见 [本机仓库数据链路](local-repo-data.md)，运行时能力见 [本机能力](local-capability.md)。

## 接口与实现

| 文件 | 职责 |
| --- | --- |
| `scripts/server/tech-notes/tech-notes.ts` | 技术笔记：`GET /api/tech/notes`（索引 + 按路径取正文）、`PATCH /api/tech/notes`（归档 / 取消归档），构建期产出 `tech-notes.index.json` 与正文快照 |
| `scripts/server/tech-notes/tech-notes-mastery.ts` | 技术笔记归档：跑 `note.py master\|restore` 改记录标记 → `export_index.py` 重建索引 → 两个文件本来就干净时提交 |

## 技术笔记页：列表按表头排序（默认学习顺序升序）

索引里的分类与分组带 `icon`（记录仓库 `categories.json` 原样导出，固定自带的 emoji），
筛选面板的分类清单与父组行直接用它；旧索引没有 `icon` 时只是纯文字，不在前端回填。
`src/pages/TechNotes` 读 learn-tech 索引，展示顺序在页面定：按当前排序列与方向排
（`utils/notes.ts` 的 `sortRecords`）。「学习顺序」比 `routeOrder` 的站号，「更新时间」比
`updatedAt`（记录仓库写入的最近改动时间，ISO 8601）；两列标题可点切换方向，规则是「点同一列反转、
换一列用该列的自然默认」（学习顺序升序、更新时间新的在前），默认学习顺序升序。
缺值（没挂路线 / 时间解析不出来）两个方向都沉到最后；主键相同时按更新时间倒序、再按 ID 升序，
保证顺序稳定。筛选只改保留哪些记录、不改这份顺序，预览翻篇也按同一份顺序；筛选的时间档仍按来源
发布时间（`publishedAt`）算，见 `NotesFilter` 的规格。排序方向只留会话内，不写 localStorage。

表格的「更新时间」列直接渲染索引的 `updatedAt`；来源发布时间与首次添加时间仍在详情弹窗的
「基础信息」表里——那两行由记录仓库 `note.py write` 渲染进笔记，本项目只读，不在页面另拼一份。

「学习顺序」列展示索引的 `routeOrder`（这条在所属分类整条路线上的绝对站号，第几站）：
规则住在记录仓库的 `note.py route_order`，`export_index.py` 导出时只在挂了路线的记录上带这个字段，
没排线的记录缺省为空串，页面显示占位符；本项目不在本地重算站号。

列表设置里可开「按分类分组」（默认平铺，偏好存 localStorage，键 `grouped`）：开启后表格按
索引的分类清单切段，清单里没声明的分类与没有分类的记录排在清单之后（没有分类的段标题写「未分类」），
段内顺序与平铺一致；空分类不出现，分组只改呈现、不改筛选与排序口径。段头走公共 `GroupHeader`
（段名 + 条数，整行可点折叠，与英语笔记页、文件页同一颗），分组时「分类」列整列收起；
收起的段不渲染行，预览翻篇按屏幕上还铺着的那一份顺序走。

### 预览弹窗的归档 / 取消归档

技术笔记没有可按目录归档的位置（笔记路径由 `category + id` 决定），所以归档不是挪文件，
而是在记录上记一个 `mastered` 标记：

- 前端只发 `PATCH /api/tech/notes`，body 是 `{ id, mastered }`；方向必须显式给，缺省不猜；
- 中间件跑 `python3 skills/tech-notes/scripts/note.py master|restore --id <id>`（cwd 是 learn-tech 根），
  再跑 `python3 scripts/export_index.py` 重建索引——只改 records 不重建，列表会停在旧状态；
- 索引里 `mastered` 只在为 `true` 时出现，未归档的记录字段与旧版一致（不会平白多出一整片 `false`）；
  前端把缺失当未归档（`asIndex` 归一化）；
- 提交：动手前先看 `records/tech.json` / `dist/tech-notes.index.json` 是否本来就脏。干净才自动提交
  （`docs(tech-notes): 归档 <id>`，正文写明来自预览弹窗）；已经脏了就只写文件、不提交，
  把「仓库里还有其它改动」这一句带回页面提示——不把别的会话的改动捎进这次提交；
- 归档不改笔记正文、不改分类与列表顺序，所以勾完留在原行；平铺时分类列补一颗「已掌握」徽标，
  分组时分类列整列收起（徽标随之隐藏，与英语笔记页同一口径）。
