# Tech：技术笔记索引与学习笔记

跨仓库写入流程见 [本机仓库数据链路](../../docs/local-repo-data.md)，运行时能力见 [本机能力](../../docs/local-capability.md)。

## 接口与实现

| 侧栏 | 页面 | 路由 | learn-tech 正文 |
| --- | --- | --- | --- |
| 笔记 | `TechStudy` | `/tech/study` | `study/<领域>/` |
| 解决方案 | `TechSolutions` | `/tech/solutions` | `solutions/<领域>/` |
| 面试题 | `TechInterviews` | `/tech/interviews` | `interviews/<领域>/` |
| 前沿动态 | `TechFrontier` | `/tech/frontier` | `frontier/<领域>/` |

笔记页单独扫描学习目录。其余三个页面共用 `src/tech/records`，按索引的 `records[].note` 前缀分流。
三个页面的网格、表格和筛选清单都按领域展示，只列本页有记录的领域，分别计算篇数。分类筛选、翻篇和列表偏好限于当前页面，双链仍可访问完整索引。

本机接口与构建快照共用 `server/tech-notes/record-path.ts`，只读取三个登记目录内的 Markdown 文件，拒绝含 `..` 的路径。
示例请求为 `GET /api/tech/notes?name=solutions/backend/transactions/savepoint.md`。静态快照在 `tech-notes/` 下保留完整相对路径，避免同名正文冲突。

| 文件 | 职责 |
| --- | --- |
| `server/tech-notes/tech-notes.ts` | 技术笔记：`GET /api/tech/notes`（索引 + 按路径取正文）、`PATCH /api/tech/notes`（归档 / 取消归档） |
| `scripts/vite/snapshots/tech-notes-snapshot.ts` | 构建期产出 `tech-notes.index.json` 与正文快照 |
| `server/tech-notes/tech-notes-mastery.ts` | 技术笔记归档：跑 `note.py master\|restore` 改记录标记 → `export_index.py` 重建索引 → 两个文件本来就干净时提交 |

## 技术笔记页：列表按表头排序（默认最近更新倒序）

索引里的分类与分组带 `icon`（记录仓库 `categories.json` 原样导出，固定自带的 emoji），
筛选面板的分类清单与父组行直接用它；旧索引没有 `icon` 时只是纯文字，不在前端回填。
`src/tech/records` 读 learn-tech 索引，展示顺序在页面定：按当前排序列与方向排
（`utils/notes.ts` 的 `sortRecords`）。「学习顺序」比 `routeOrder` 的站号，「更新时间」比
`updatedAt`（记录仓库写入的最近改动时间，ISO 8601）；两列标题可点切换方向，规则是「点同一列反转、
换一列用该列的自然默认」（学习顺序升序、更新时间新的在前），默认最近更新倒序——
与全站本地文件类页面的默认口径一致。
缺值（没挂路线 / 时间解析不出来）两个方向都沉到最后；主键相同时按更新时间倒序、再按 ID 升序，
保证顺序稳定。筛选只改保留哪些记录、不改这份顺序，预览翻篇也按同一份顺序；筛选的时间档仍按来源
发布时间（`publishedAt`）算，见 `NotesFilter` 的规格。排序方向只留会话内，不写 localStorage。

表格的「更新时间」列直接渲染索引的 `updatedAt`；来源发布时间与首次添加时间仍在详情弹窗的
「基础信息」表里——那两行由记录仓库 `note.py write` 渲染进笔记，本项目只读，不在页面另拼一份。

「学习顺序」列展示索引的 `routeOrder`（这条在所属分类整条路线上的绝对站号，第几站）：
规则住在记录仓库的 `note.py route_order`，`export_index.py` 导出时只在挂了路线的记录上带这个字段，
没排线的记录缺省为空串，页面显示占位符；本项目不在本地重算站号。

这三个页面不分段：条目就是记录本身，分类已由文件夹承担，列表设置里也没有「分组展示」这一档——
网格与表格都平铺，归档只改记录标记、不另起一段，预览翻篇按屏幕上铺着的那一份顺序走。

同一颗设置图标里还有「视图形态」（网格 / 表格，默认网格，键 `view-mode`）：两档看同一层，共用同一棵目录树（`utils/grid.ts` 拼树，`useCollectionTrail` 记下钻）。
网格走公共 `CollectionGrid`，与文件页同一档瓦片与顶部路径条；表格把这一层的分类组 / 分类排成
文件夹行（公共 `CollectionFolderRow`：文件夹图标 + 名称 + 篇数，点开进下一层），路径条走公共
`CollectionShell` 压在表格上方、可点回任一层，`⌘↑` 两档都回上一层。
分类与父组的先后同样按「组内最新更新时间」倒序（父组把自己和子孙一起比，父组与顶级分类在同一层比，
同刻先父组、再清单顺序；父组里的子分类同一口径），空分类不产生文件夹。瓦片悬停右上角浮出与表格行尾同口径的两颗：置物架
（加入 / 移出，按标题认篇）与复制（抄本篇的相对路径 `record.note`）。两档点开一篇，预览翻篇与计数都只在这一个文件夹内走；
`⌘↑` 回上一层（`useCollectionTrail` 给 `canGoUp` / `goToParent`，挂到页面壳的 `onNavigateParent`）。

### 预览弹窗的正文缓存（命中即不重取）

本机接口的请求与响应都带 `no-store`，浏览器缓存帮不上忙；`utils/note-cache.ts` 按笔记路径
把**正文 + 摘要**存在本进程内存里（最多 20 篇、写入后 10 分钟内有效，实例由公共
`@/utils/content-cache` 的 `createContentCache` 建，全站五处 md 预览共用这一份实现）：

- 命中就当作这一篇的正文直接上屏、不铺骨架，**打开时不再补后台请求**——同一页里反复打开、
  翻过去再翻回来、切页回来重开都不重复读盘；没命中才开弹窗等着取，取不到在正文位写「读取失败」。
- 新鲜度只靠两条兜底：写入后 10 分钟过期（过期按「没缓存」重取）、弹窗 header 的刷新按钮
  只重取当前这一篇（不铺骨架，自带 loading，失败在弹窗里提示）。页面卸载不再清空缓存。
- 不写 localStorage、不进置物架快照；归档（下面一节）不关弹窗、原地改勾选框，回写时把最新正文
  与摘要一起存回缓存，所以归档后关掉再开也不读盘。
- 置物架里那扇技术笔记窗走同一个 `useActiveNote`，共用这份缓存与同一套口径；窗口要按标题 / 路径
  找回记录时读的是**列表索引缓存**（`@/utils/list-index-cache`，键 `tech-notes`，8 份 / 10 分钟），
  命中就不再开窗重扫一遍索引。

### 预览弹窗的归档 / 取消归档

技术笔记没有可按目录归档的位置（笔记路径由 `category + id` 决定），所以归档不是挪文件，
而是在记录上记一个 `mastered` 标记：

- 前端只发 `PATCH /api/tech/notes`，body 是 `{ id, mastered }`；方向必须显式给，缺省不猜；
- 中间件跑 `python3 skills/solution-notes/scripts/note.py master|restore --id <id>`（cwd 是 learn-tech 根），
  再跑 `python3 scripts/export_index.py` 重建索引——只改 records 不重建，列表会停在旧状态；
- 索引里 `mastered` 只在为 `true` 时出现，未归档的记录字段与旧版一致（不会平白多出一整片 `false`）；
  前端把缺失当未归档（`asIndex` 归一化）；
- 提交：动手前先看 `records/tech.json` / `dist/tech-notes.index.json` 是否本来就脏。干净才自动提交
  （`docs(tech-notes): 归档 <id>`，正文写明来自预览弹窗）；已经脏了就只写文件、不提交，
  把「仓库里还有其它改动」这一句带回页面提示——不把别的会话的改动捎进这次提交；
- 归档不改笔记正文、不改分类与列表顺序，所以勾完留在原行；分类列补一颗「已掌握」徽标。

## 学习笔记页（`/tech/study`）：按目录现扫，只读

`study/` 是记录仓库的另一个根：这里放「概念 / 机制 / 演示 / 练习」的学习笔记，
不进 `records/tech.json`、不进 `tech-notes.index.json`，也不归 `note.py check` 管，
所以索引没有缓存文件可读——每次现扫目录。

| 文件 | 职责 |
| --- | --- |
| `server/study/study-notes-index.ts` | 递归扫 `study/` 下的全部 `.md`（软链不跟随），拼索引：分类 = 一级目录，根目录文件归入「根目录」，标题取正文第一个 H1 并去掉结尾「学习笔记」，`updatedAt` 取文件 mtime，按更新时间倒序；顺带解析每份 `目录.md` 正文里站内链接的先后，拼成 `orders`（层路径 → 子项名，仓库相对与相对本篇两种写法都认，外链与重复项跳过） |
| `server/study/study-notes.ts` | `GET /api/tech/study` 返回索引，`GET /api/tech/study?name=study/database/表.md` 返回 `{ name, content }`；只放行 `study/` 下的 `.md` 路径，拒绝路径穿越、反斜杠、空字节和软链，只读 |
| `scripts/vite/snapshots/study-notes-snapshot.ts` | 构建期写 `study.index.json`，并按 `study/...` 原路径把正文落进 `dist/` |

- 静态托管没有 API 时前端回退读 `study.index.json`，正文按相对路径取（逐段 URL 编码）；
- 预览正文按路径记在页面层（`utils/note-cache.ts`，公共 `@/utils/content-cache`，20 篇 / 10 分钟）：
  打开命中就直接上屏、**不再补请求**（切页回来重开也直接命中），想拿最新内容用弹窗 header 的刷新按钮；
- 分类取自 `study/` 的一级目录：**目录在、还没有笔记的领域也出现在筛选面板里**（`count` 为 0），
  否则空库时面板没有可选分类；领域顺序和名称读取 learn-tech 的 `solutions/categories.json`，未登记的目录直接显示目录名；
- 页面只读：不提供归档、删除、编辑——学习笔记的写入归记录仓库的 `skills/study-notes`
  （显式调用，参数 `<领域>:<主题>`），本项目不复制那条路径；
- 列表设置里可切「视图形态」（网格 / 表格，默认网格）：两档看同一层，树都是
  「全部 → 领域 → 目录 → … → 笔记」，像访达一样逐层点进去（`useCollectionTrail` 记下钻）。
  网格走公共 `CollectionGrid`；表格把这一层的领域 / 目录排成文件夹行（公共 `CollectionFolderRow`），
  路径条走公共 `CollectionShell` 压在表格上方、可点回任一层，`⌘↑` 两档都回上一层。
  「分组展示」（默认开启）只有两段：**Markdown** 与 **文件夹**——这一层的笔记全落在「Markdown」段里，
  **目录篇压「目录」徽标并排在这一段第一位**
  （`utils/study.ts` 的 `directoriesFirst`，两种排序下都成立），其余笔记按当前列表顺序；
  「文件夹」段垫在这两段的最后（网格里自成一段、表格里是段头行 + 文件夹行，都可折叠），
  它只是去下一层的入口，不再挡在笔记前面（`CollectionGrid` 的 `groupOrder="entries-first"`）。
  `study/database/表.md` 与 `study/database/表/…` 在两档里都并排（一个是 Markdown 段里的条目、一个是可点进去的文件夹），
  不再并进同名段。
  瓦片悬停右上角（与文件页瓦片同一个角）浮出与表格同一档的两颗：置物架（加入 / 移出，按标题认篇）与复制
  （抄 `record.path`，即 `study/<领域>/…md`）；文件夹瓦片没有这两颗。学习笔记收起后由架窗自己的只读后备
  接管（`useShelfStudyMarkdownNote`，共用页面那份正文缓存；按路径找回记录时读列表索引缓存
  `tech-study`），页面切走、刷新都还能读，重开同一扇窗不再重扫索引。
  网格里点开一篇，预览翻篇与计数只在这一个文件夹内走；`⌘↑` 回上一层（与方案页同一套，走 `canGoUp` /
  `goToParent` 挂到 `onNavigateParent`）。
- 列表设置里还有「列表顺序」（键 `sort`，分段按钮两档）：只有两档——「更新时间」（默认，方向固定新的在前，表头不提供点击换序）
  与「目录顺序」。改完即作用于网格的文件夹顺序、表格的行顺序与预览翻篇；「目录顺序」按这一层 `目录.md`
  里链接的先后排（读索引 `orders`），目录篇没列到的文件夹回落「这一层最新一篇的更新时间」倒序、
  没列到的笔记沿用「更新时间新的在前」。
- 拆分模式下的母篇目录（`study/<领域>/<主题>/目录.md`，H1 形如「表 · 目录」）在网格与表格标题行都压一枚
  「目录」徽标（`blue`，`utils/study.ts` 的 `isDirectoryNote` 按标题结尾 `· 目录` 判定；单篇不带徽标）。
- 正文里的索引链接（`[标题](study/…/xxx.md)` 相对路径）点开是**压进引用层栈**：主预览那篇不动，
  栈顶一层带「返回上一篇」，`Esc` / 返回弹栈回到上一层，而不是退回主预览。命中范围是**全部学习笔记**，
  不是屏幕上筛剩的那几篇——筛选只决定展示哪些行，指向被筛掉那篇的路径照样能点开；真正找不到才不动作
  （与其它笔记页同一口径，不改成「直接换篇」）。栈骨架见 `src/pages/EnglishReviewNotes/README.md` 的「正文双链」一节。
