# GovJobNotes：公考笔记和练习记录

跨仓库写入流程见 [本机仓库数据链路](../../../docs/local-repo-data.md)，运行时能力见 [本机能力](../../../docs/local-capability.md)。

## 接口与实现

| 文件 | 职责 |
| --- | --- |
| `server/gov-job/gov-job-notes.ts` | 公考：`GET /api/gov-job/notes`（列表 / 按路径取正文），构建期产出 `gov-job-notes.index.json` 与正文快照 |
| `server/gov-job/gov-job-notes-store.ts` | 公考只读侧：合并笔记 / 错题索引与磁盘上的 md，派生条目类型（知识点 / 错题 / 练习记录）与复习字段 |
| `server/gov-job/gov-job-contract.ts` | 公考契约：仓库定位（默认 `../learn-gov-job`）、`CONTRACT_VERSION` 与五项路径核对 |

## 公考页：知识点 / 错题 / 练习记录同页只读

`src/pages/GovJobNotes`（路由 `/gov-job/notes`）读 learn-gov-job，把三类内容放在同一份列表里看：

- 笔记索引 `records/gov-job.json`（`records`）与错题 `errors/errors.json`（`errors`）合并成元数据，
  按 `note` 字段对上磁盘路径；磁盘上扫 `notes/<分类>/*.md` 与 `errors/<分类>/*.md`，索引里没有的文件
  （目前是 `notes/<分类>/<分类>-练习记录.md`）也照常列出，标题取 H1、更新时间取文件 mtime。
- 条目类型由位置与文件名派生：`errors/` 下是错题，`notes/` 下文件名含「练习记录」的是练习记录，
  其余是知识点；分类键取索引的 `category` / `subject`，缺失时取目录名。
- 复习字段只透传索引：`nextReview`、`reviewCount`、`streak`、`lapseCount` 与掌握态
  （笔记看 `masteredAt`，错题看 `status === 'mastered'`）。排期规则住在记录仓库的
  `note.py review` / `errreview`，本项目不算日期、不写回。
- **页面只读**：不提供编辑、删除、归档与复习打卡；复习用数据仓库自己的命令（`note.py due` /
  `review` / `errreview`），改完刷新页面就能看到新排期。这样避免在本项目复刻目标仓库的排期与校验规则。

接口与快照：

| 入口 | 返回 | 用途 |
| --- | --- | --- |
| `GET /api/gov-job/notes`（构建期 `gov-job-notes.index.json`） | 分类清单 + 每条摘要 | 首屏列表 |
| `GET /api/gov-job/notes?name=notes/…md`（构建期 `gov-job-notes/<相对路径>`） | 这一篇的正文 | 打开预览、刷新正文 |

前端按 `isLocalCapable()` 切换接口与快照，正文路径逐段 `encodeURIComponent`（整串编码会把 `/` 编成
`%2F`，静态文件与中间件都取不到）。契约每次请求都核对：`contractVersion` 必须等于
`CONTRACT_VERSION`，`notesDir` / `errorsDir` / `recordsFile` / `errorsFile` / `categoriesFile`
必须与读盘常量一致；对不上回 500 + 差异，构建期直接失败。

页面形态：三档都在标题栏的列表设置里切（视图形态，默认看板）。看板按分类清单分列（列内沿用表格当前排序，空列保留），表格只列当前这一层、分类是文件夹行（公共 `CollectionFolderRow`，路径条走 `CollectionShell`），网格走公共 `CollectionGrid`——两档共用同一棵树「全部 → 分类 → 条目」，文件夹与条目顺序直接用看板那一份列，空分类不产生文件夹；瓦片末行是更新时间 + 一句类型（知识点 / 错题 / 练习记录），两段之间一条短竖线。网格的列表设置里还有「分组展示」（默认开启，只在网格下露出）：文件夹自成「文件夹」段排在条目段之前，条目按类型切成可折叠段（知识点 / 错题 / 练习记录，段序按段内最新更新倒序），段头已经写着类型、瓦片末行不再重复压同名徽标。收起哪几段存在 `localStorage`（`constants.ts` 的
`GROUP_COLLAPSE_STORAGE_KEY`，刷新后保持；某一类条目全没了就把它的段键清掉）。两档点开一条，预览翻篇与计数都只在这一个分类里走，回上一层用 `⌘↑`（挂 `MenuContentLayout` 的 `onNavigateParent`）。
看板 / 表格 / 网格共用同一份筛选
与排序（分类 / 下次复习 / 更新时间，默认更新时间倒序）。筛选分两处：标题栏筛选按钮的面板里是
关键词（匹配标题、摘要、标签与分类名）、复习状态（全部 / 已过期 / 今天到期 / 7 天内 / 未排期）与分类，
与类型一起进地址栏 query（`q` / `c` / `u` / `k`，缺省档不写参数）；类型不在面板里，
它在标题栏指标上：点知识点 / 错题 / 练习记录可多选、再点一次取消。两处条件叠加生效。标题栏指标按全部数据算，不受筛选影响：知识点、错题篇数、
练习记录份数（有才显示）；复习排期相关的只看筛选面板那一处，标题栏不再摆「到期」。预览弹窗的正文筛选与列表筛选是两套：范围是「全部内容 /
只看错题 / 练习历史 / 当前这一篇的其余 `##` 小节」（小节档从正文动态取，同名小节合并，如练习记录每轮的
`## 🧪 本轮习题`），再叠加关键词（不区分大小写、按块匹配、命中块只留祖先标题）。
「只看错题」与英语笔记同一口径：`### n. …` / `### 第 n 题` 题目块里 `**判定**` 不是 ✅ 的留下
（没写判定不算），每轮开头的得分表跟着一级标题保留；错题文件本身整篇是错题，不给这一档。
「练习历史」这一档（下拉里由 `## 🧪 本轮习题` 映射而来，存值 `history`）只留文档标题与文首
那份各轮链接索引，不铺开任何一轮的得分表与题目。子区域预览（锚点一节 / 折叠块）的「只看错题」勾选框只在有题目块的
段落出现，复用同一个 `filterGovJobMarkdown`。条件存 `gov-job-notes:preview-scope` / `gov-job-notes:preview-keyword`，
存储值是小节标题原文或 `wrong`，切到不适用这一档的文档时按「全部」展示但不改存储值。
面板本身与英语笔记共用 `src/components/panels/MarkdownPreviewFilterPanel`，切块共用
`src/utils/markdown-chunks.ts`。预览正文按笔记名记在页面层（`utils/note-cache.ts`，公共
`@/utils/content-cache`，20 篇 / 10 分钟）：打开命中就直接上屏、**不再补请求**，想拿最新内容用弹窗
header 的刷新按钮；架窗后备路径按路径找回条目时同样读列表索引缓存，命中就不再请求列表接口。
