# EnglishReviewNotes：英语复习笔记、语法与知识库

一份英语数据规格，覆盖三个入口：实现在 `src/pages/EnglishReviewNotes`、`EnglishGrammar`、
`EnglishKnowledgeBase` 与 `server/english`，规格只写在这一份里。

## 三个入口

| 菜单 | 页面路由 | learn-english 中的数据 |
| --- | --- | --- |
| 复习 | `/english/review-notes` | `notes/` 下的逐条笔记，含 `notes/grammar/` |
| 语法 | `/english/grammar` | `grammar/<分类>/…md` 下的独立专题 |
| 知识库 | `/english/knowledge-base` | 学习中与已掌握的记录 |

语法专题由英语仓库的 `english-grammar` 技能写入。工作台只读，与技术笔记共用 `src/study`、
`server/study` 和构建插件，网格、表格、筛选、内链和置物架恢复按同一套规则工作。
索引缓存、视图和阅读偏好按 `english-grammar` 区分，正文按含根目录的仓库相对路径区分。

- 本机 `GET /api/english/grammar` 每次核对契约后扫描 `grammar/` 下的全部 Markdown，返回 `categories`、`orders`、`records`、`count`、`generatedAt`。分类名取一级目录，根目录文件归入「根目录」，标题取首个一级标题，缺失时用文件名；`orders` 是各层 `目录.md` 里站内链接的先后（层路径 → 子项名），列表的「目录顺序」读它。
- 同一接口加 `?name=grammar/分类/主题.md` 返回 `{ name, content }`。路径穿越、空路径、反斜杠、空字节与软链不开放，非法路径回 400，缺失回 404，契约不匹配回 500。
- 静态托管读取 `grammar.index.json` 和 `grammar/` 原路径下的正文。目录篇命名为 `目录.md`，链接用 `[标题](grammar/分类/主题.md)`。
- 列表设置（与技术笔记同一套 `src/study`）：视图形态（网格 / 表格）、分组展示（笔记落在「Markdown」段且排在最上、目录篇排该段第一，「文件夹」段垫底）、
  列表顺序（分段按钮，更新时间固定新的在前 / 目录顺序两档），口径见 [技术笔记与学习笔记](../../tech/README.md) 的学习笔记页一节。

跨仓库写入流程见 [本机仓库数据链路](../../../docs/local-repo-data.md)，运行时能力见 [本机能力](../../../docs/local-capability.md)。

## 接口与实现

| 文件 | 职责 |
| --- | --- |
| `server/english/english-notes.ts` | 路由壳：只做请求解析与响应 |
| `server/english/english-notes-store.ts` | 只读侧：读盘、解析摘要、文件名合法性、读分类清单 |
| `server/english/english-notes-write.ts` | 保存一篇笔记：跑记录仓库的 `note.py write`，把「写没写进去 / 校验问题」收敛成页面要的形状 |
| `server/english/english-notes-delete.ts` | 删除一篇笔记：跑记录仓库的 `learning_records.py delete-note`，把它的结果收敛成页面要的形状 |
| `server/english/english-notes-mastery.ts` | 归档 / 取消归档一篇笔记：跑 `note.py master` / `restore` 把 md 在分类目录与 `archived/` 之间挪一次，核对脚本回显的新路径 |
| `server/english/english-records.ts` | 知识库路由壳：`GET /api/english/records`（列表 / 按 ID 详情）、`DELETE`（删除记录），构建期产出记录快照 |
| `server/english/english-records-store.ts` | 记录库只读侧：合并学习 / 已掌握两个目录、按更新时间倒序、ID 与详情路径校验 |
| `server/english/english-records-delete.ts` | 删除一条记录：跑 `learning_records.py delete-record`，只删记录、笔记不动 |
| `server/english/english-contract.ts` | 契约期望值的唯一来源：`repoDirOf`、`REPO_EXPECTATION`、`contractIssue`（笔记与记录共用） |
| `server/english/english-notes-commit.ts` | 英语仓库的提交口径：保存 / 归档 / 删除各提交哪些路径、标题怎么写 |

## 契约文件：记录仓库声明，本项目核对

本机仓库的数据不能照着印象读：`../learn-english/contract.json` 由记录仓库自己声明本工作台依赖的
那几件事，`server/english/english-notes-contract.ts` 逐项核对，对不上就把差异说出来，而不是让页面
「正常但为空」。

| 字段 | 本项目对应的来源 |
| --- | --- |
| `contractVersion` | `english-notes-contract.ts` 的 `CONTRACT_VERSION`（本项目支持的版本） |
| `python` | 写 / 删脚本跑 `python3` |
| `grammarDir` | `english-contract.ts` 的 `GRAMMAR_DIR` |
| `notesDir` | `english-notes-store.ts` 的 `NOTES_DIR` |
| `recordsDir` | `english-records-store.ts` 的 `RECORDS_DIR` |
| `masteredRecordsDir` | `english-records-store.ts` 的 `MASTERED_RECORDS_DIR` |
| `categoriesFile` | `NOTES_DIR` + `CATEGORY_CONFIG_FILE` |
| `commands.writeNote` | `english-notes-write.ts` 的 `NOTE_SCRIPT` + `write` |
| `commands.deleteNote` | `english-notes-delete.ts` 的 `DELETE_SCRIPT` + `delete-note` |
| `commands.deleteRecord` | `english-records-delete.ts` 的 `RECORD_SCRIPT` + `delete-record` |

- 脚本路径、笔记目录、分类清单文件只在各自的模块里写一份，契约与它们比，本项目内部不再抄第二份；
- 时机：`pnpm dev` 启动时对不上只在日志里 warn，英语接口每次请求都重新核对并回 500 + 原因，
  其它页面不受影响；`pnpm build` 直接失败（构建产物整份来自记录仓库，契约不对就不发快照）；
- 每次请求都读一遍契约（几行 JSON，成本远低于一次笔记读盘）：记录仓库改了契约，页面立刻报差异，
  不必等重启；
- 旧进程识别：dev / preview 启动时把插件代码读进内存一次，之后改源码不热更新。`contractIssue`
  先比对内存里的 `CONTRACT_VERSION` 与磁盘源码版本，对不上直接提示重启 dev / preview 服务，
  不误报成记录仓库漂移；
- 契约版本是旧进程识别的唯一哨兵：无论记录仓库侧还是本项目侧改了上面任一字段（含脚本路径常量），
  都要把 `contractVersion` / `CONTRACT_VERSION` 一起 +1；只改常量不升版本，长跑的 preview 进程
  仍持旧内存常量，旧进程识别会漏掉，页面误报成「记录仓库契约漂移」而不是提示重启服务；
- 记录仓库侧由 `RepoContractTest`（`english-teaching/tests/test_rule_invariants.py`）保证声明与
  实际目录 / 子命令一致，契约写歪了它先失败；`contract.json` 由记录仓库的生成脚本按真实骨架
  产出，技能目录改名后在仓库侧回写，本项目不抄第二份路径。

## 分类清单不在本项目

笔记的分类键、中文标题、看板列顺序与「是否展示」只有一份来源：记录仓库的
`notes/categories.json`。`english-notes-store.ts` 把它和笔记一起读出来，
随 `{ categories, notes }` 一起返回（本机接口与构建索引都带），前端只消费、不维护分类表。

- **不要在 `src/pages/EnglishReviewNotes/constants.ts` 里再写一份分类数组**：那样记录仓库加分类，
  页面会把新前缀的笔记静默隐藏。
- 清单缺失或格式不对时按空数组处理，前端回落为「按笔记里出现的分类键成列、标题用键名」；
  笔记里出现、清单没声明的键同样成列，按键名追加在末尾。
- 清单里标 `hidden` 的分类（如套题 `paper`）不进看板与表格，也不占翻页计数。

## 笔记按分类分目录，归档在 `archived/`

记录仓库的笔记放在 `notes/<category>/<category>-<slug>.md`，目录名与文件名前缀
必须一致（`errors/errors-back-west-spacing.md`），目录根只放 `categories.json` 与 `README.md`。
**唯一的例外是归档目录 `archived/`**：`archived/<category>-<slug>.md` 保留原分类前缀
（只挪位置、不改名，所以记录 ID、复习索引与按路径引用都不变），它是归档而不是分类，
不进 `categories.json`。读盘侧据此做四件事：

- `isNoteName` 校验的是**相对笔记目录的路径**：`<category>/<category>-<slug>.md`，目录与前缀不一致、
  旧版平铺名（`errors-foo.md`）、路径穿越写法一律拒绝；`archived/<category>-<slug>.md` 只校验形态，
  目录不再要求等于前缀（首段仍必须是已声明分类的前缀）；
- 列表摘要的 `name` 就是这条相对路径（`errors/errors-a.md` / `archived/errors-a.md`），
  前端不要自己拼目录；摘要另带 `mastered` 布尔值，取自路径在不在归档目录里；
- 构建产物按同一路径落文件（`english-notes/<category>/<file>.md`、`english-notes/archived/<file>.md`），
  前端取正文时逐段编码，整串 `encodeURIComponent` 会把 `/` 编成 `%2F`，静态文件与中间件都取不到。

## 列表只发摘要，正文按名取

列表要展示的只有「文件名 / 分类 / 目标知识点 / 下次复习 / 笔记更新时间」，正文只在打开某一篇时才有用。
所以读盘侧把这两件事拆开：

| 取数入口 | 内容 | 用途 |
| --- | --- | --- |
| `GET /api/english/notes`（构建期 `english-notes.index.json`） | 分类清单 + 每篇**摘要** | 首屏列表 |
| `GET /api/english/notes?name=…`（构建期 `english-notes/<category>/<文件名>`） | 这一篇的摘要 + 正文 | 打开预览、保存后重取 |
| `PATCH /api/english/notes`（本机接口，body `{ name, mastered }`） | 变更后的 `{ name, mastered, moved, commit }` | 预览弹窗的「归档」勾选框 |

- 摘要里的 `categoryKey` / `topic` / `updatedAt` / `nextReviewAt` / `recordId` 由
  `english-notes-store.ts` 读盘时解析好
  （正文基础信息表优先，分类缺失回落文件名、时间缺失回落文件 mtime；「下次复习」没有排期时是 `null`；
  `recordId` 是正文记录 ID，双链按它定位，取不到为空串）。
  **前端不要再扫正文**：那等于列表必须带着全部正文下发，每进一次页面多付几百 KB。
- 摘要**只读文件头**（`readNoteHead`，上限 16KB、截到整行）：基础信息表在正文最前面，正常笔记
  不必把整篇正文读进内存；文件头被截断且信息表没完整落在里面时才回落整读。读盘并发也封顶，
  摘要的内存峰值不随笔记总数线性上涨。
- 正文按名取是唯一路径，**别在列表里再塞一份 `content` 当兜底**：旧副本会让页面显示与源文件
  不一致的内容，比读失败更糟。
- 纯静态托管时每篇正文是独立静态文件；取不到时页面明确报错并关弹窗，不用空正文冒充一篇。
- 列表页的正文位有 loading 态（`MarkdownPreviewModal` 的 `loading`），取正文期间不给编辑 / 刷新入口。

## 正文双链：引用层栈一层层叠上去，收架后由架窗画栈顶那层

正文里的 `[[<记录 ID>|<原文字样>]]` 由 `FreeMarkdown` 转成 `note://` 链接，点击落到
`MarkdownPreviewModal` 的 `noteLink`：

- 命中按 `recordId`，在**全部笔记**里找（列表筛选只决定展示哪些行，不改变仓库里有哪些笔记，
  指向被筛掉那一篇的双链照样要能打开）；找得到就压到**引用层栈**上——主预览那篇不动，
  栈顶一层带「返回上一篇」，`Esc` / 返回弹栈回到上一层，而不是退回主预览。真正找不到
  （这条记录已不存在）才不动作。
- 命中逻辑只有一份：`MarkdownPreviewModal/utils/note-link.ts` 的 `createNoteLink`（随组件入口导出），
  英语 / 技术方案 / 技术笔记 / 公考四个页面的主层、引用层与架窗后备窗都调它，只是各自给 key 字段
  与「打开」的参数形态。
- 引用层栈骨架收在公共 hook `useNoteReferenceStack`（`src/hooks/`）：压栈 / 弹栈 / 去重 / 清栈 /
  每项正文与加载态跨页面共用；取数、缓存、失败提示与摘要回灌各页面注入。栈里已有同一条不重复压；
  主预览关闭时整份栈一并清空，不留悬空引用层。
- **收进置物架后栈顶这层归架窗画**：英语页收架走 `onMinimize`，页面弹窗只是隐藏、`active` 还留着；
  若引用层仍开在页面上，会被铺满的架窗整个盖住，用户看到的就是「点了双链没反应」。所以页面把
  栈顶一层快照登记成 `reference`，由架窗叠一扇同口径的引用层（1001 档，见
  [置物架](../../shelf/README.md)）；页面引用层的 `opened` 与主弹窗同一口径（`active` 在且未收架）。

## 列表排序与分组

表格行按当前排序列与方向排（`utils/notes.ts` 的 `sortNoteRows`）：分类按清单顺序、下次复习 / 更新时间比时间戳，缺值沉到最后；默认按更新时间倒序。

分组显示时表格与网格都按条目类型切段「Markdown / 已归档」：网格里文件夹另自成「文件夹」段排在条目段之前；条目段序按段内最新一篇的更新时间倒序（最近动过的排最前），段内仍是表格当前的排序，切段只决定「哪一段先出现」。看板列与分类文件夹不跟随表格排序：固定按「列内最新一篇的更新时间」倒序，空列沉到最后。

外观都在标题栏的列表设置里：视图形态（网格 / 看板 / 表格，默认网格，键 `view-mode`）与分组展示
（默认开启，显式关过才记住关；表格分组时段头吸顶，滚到表头下沿停住；两档都按条目类型切成
「Markdown / 已归档」两段，段头写了类型、瓦片末行不再重复压「已归档」）。收起哪几段存在
`localStorage`（`constants.ts` 的 `GROUP_COLLAPSE_STORAGE_KEY`，网格与表格共用一份，刷新后保持；
某一类笔记全没了就把它的段键清掉）。
网格走公共 `CollectionGrid`，树是「全部 → 可见列 → 笔记」，与看板的分列同一份口径（分组时
「已归档」自成一格），空列不产生文件夹；不在「已归档」那一格时，归档笔记的瓦片末行补一句「已归档」。
表格走同一棵树：这一层的分类排成文件夹行（公共 `CollectionFolderRow`），路径条走公共
`CollectionShell` 压在表格上方、可点回任一层，`⌘↑` 两档都回上一层。
瓦片悬停右上角（与文件页瓦片同一个角）浮出与表格行尾、看板行尾同口径的两颗：置物架（加入 / 移出）
与复制（抄这篇的相对路径 `getNoteRelativePath`）。
网格里点开一篇，预览翻篇与计数只在这一个文件夹内走；`⌘↑` 回上一层（`canGoUp` / `goToParent` 挂到
页面壳的 `onNavigateParent`，键位监听不在页面）。

## 记录库（知识库页面）：合并两个目录，删除也交给记录仓库

「知识库」页面（`src/pages/EnglishKnowledgeBase`）展示记录仓库的两份记录：

| 目录 | 文件形态 | 状态 |
| --- | --- | --- |
| `learning-records/<category>.json` | 对象，记录在 `records` 映射下（键是记录 ID） | `learning` / `familiar` |
| `mastered-learning-records/<category>.json` | 根节点就是记录数组 | 一律按 `mastered` |

`english-records-store.ts` 把两边摊平成同一种 `RecordDetail`：已掌握记录字段更精简，缺失的
复习次数 / 历史 / 下次复习时间在这里补成 0 / 空数组 / null，掌握分记 10。**页面不要自己判目录**。

- **排序**：中间件按 `updatedAt`（`last_reviewed_at / last_learned_at / mastered_at / first_learned_at`
  里最新的一个）倒序下发，保证顺序稳定；知识库页面展示时默认按 `updatedAt` 倒序——新的在前、
  没更新时间的沉到最后；表头「下次复习」「最近更新」两列可点切换排序
  （方向与切换规则走 `useTableSort`，缺值沉到最后）；状态分段四档（全部 / 学习中 / 熟悉 / 已掌握），
  默认「全部」（三档一起看，不按状态筛）；每个「状态 × 分类」组合各自按当前排序列取前 50 条（组合内先排好再截，合并后再全局排一遍），
  搜索与筛选仍作用于全库，某组合被截过时表头写成「展示数 / 命中数」，标题旁 `stats`
  同步挂一条纯文案「每类各状态按最近更新 / 下次复习取前 50 条」（随当前排序列变；未被截断时不挂，不做悬停 tip）。
  标题栏的列表设置可切「视图形态」（网格 / 表格，默认网格）与「分组展示」（默认开启；两档都按学习状态
  「学习中 / 熟悉 / 已掌握」切成可折叠段，网格里文件夹另自成「文件夹」段排在条目段之前）：网格走公共
  `CollectionGrid`，表格把这一层的分类排成文件夹行（`CollectionFolderRow`）、路径条走 `CollectionShell`，
  两档共用同一棵树「全部 → 分类 → 记录」，
  分类文件夹按「分类里最新更新的一条」倒序（最近动过的分类排最前，与全站默认排序同一口径）、空分类不产生文件夹，瓦片末行是更新时间 + 一句复习状态；瓦片悬停右上角浮出与表格行尾
  同口径的两颗：置物架（加入 / 移出，按 `recordShelfDraft` 收这条记录的详情；表格行没有这颗）与复制，抄的是**记录 ID**
  （`<分类>:<键>`，详情按它取）而不是路径——记录库里没有逐条笔记的文件路径。网格里点开一条，详情翻篇与删除
  只在这一个文件夹内走。分类既已由文件夹承担，表格分组时「分类」列整列收起（段头写着学习状态），
  段头走公共 `GroupHeader`、默认吸顶、可折叠；分类文件夹的顺序仍归 `utils/groups.ts` 的
  `groupRecordsByCategory`（网格树与表格文件夹行共用这一份），分组只作用于各分类截出的这一份，
  详情翻篇按屏幕上的视觉顺序（跳过收起的段）走；两档 `⌘↑` 都回上一层。
- **容错**：ID 分类与文件名不一致、状态认不出的记录直接丢弃；单个分类文件坏掉只丢那一类，
  不影响整页（与笔记读盘同一口径）；
- **列表只发摘要**：`GET /api/english/records` 返回 `RecordSummary[]`（不带讲解 / 例句 / 复习历史），
  打开某条时 `GET /api/english/records?id=<category>:<key>` 只读那一个分类文件取详情；
  摘要走独立的推导（`collectRecordSummaries` 不构造 `RecordDetail`，分类文件逐个读），
  不为列表把全库详情摊进内存；
- **连续满分计数**：已掌握记录的 `mastered_ten_streak`（连续 10 分抽查次数）随摘要一起下发，
  列表的「连续满分」列与详情统计行都直接展示这个数；学习中的记录没有这个计数，前端显示占位而非 0。
  清零与满额自动归档的规则住在记录仓库（见其 README），本项目**只读这个数**，不在本地再判一次阈值；
- **构建产物**：`english-records.index.json`（摘要）与 `english-records/<category>/<key>.json`（详情），
  前端 `records-api.ts` 的 `DETAIL_DIR` 必须与插件常量 `RECORDS_DETAIL_DIR` 一致；
- **ID 口径**：`<category>:<key>`，分类小写字母、key 小写字母 / 数字 / 连字符，`isRecordId` 是唯一校验，
  删除请求在拼命令前必须先过它（脚本自己也会再校验一次）。

删除走 `DELETE /api/english/records?id=…`（仅本机宿主）：`english-records-delete.ts` 跑
`python3 skills/english-teaching/scripts/learning_records.py delete-record --id <id>`（cwd 是记录仓库根，
上限 30s），收敛成 `{ id, category, status, title, file, noteFile }` 并核对脚本回显的 ID；
随后 `english-notes-commit.ts` 的 `commitRecordDeletion` 只 stage 脚本报出来的那份记录文件，
提交标题 `[records]: 删除 <key>`，提交后推送（推送失败不阻断删除，原因回传页面）。

- **只删记录、不删笔记**：记录删掉后笔记仍在，属于记录仓库自己的语义，本项目不额外动 md；
- **脚本报「记录已不存在」时按成功口径提示**：翻译成「这条记录已经不在了」，不是错误；
- **不在本项目改记录 JSON**：锁、`revision`、未掌握 / 已掌握拆分、原子替换都在源头脚本里，
  与「删除一篇笔记」同一套理由。

## 笔记正文的进程内缓存（英语笔记页）

反复打开同一篇不该每次都重取正文：本机请求带 `cache: 'no-store'`、响应也带
`Cache-Control: no-store`，浏览器缓存本来就不生效。`src/pages/EnglishReviewNotes/utils/note-cache.ts`
按笔记名把**正文 + 摘要**存在本进程内存里（实例由公共 `src/utils/content-cache.ts` 的
`createContentCache` 建，与技术方案 / 技术笔记 / 公考 / 文件页共用同一份实现）：

- 命中就是这一篇的正文：直接上屏、不铺骨架，**打开时不再补后台请求**——反复打开、切页回来重开、
  从置物架再开一扇都不重复读盘。
- 不写 localStorage、不进置物架快照；容量 24 篇、最后一次写入起 10 分钟有效，过期按「没缓存」
  重新取；页面卸载不再清空缓存。想拿仓库里的最新改动，用弹窗 header 的刷新按钮。
- 保存 / 刷新 / 删除由 `useActiveNote` 回写、摘除；置物架里那扇英语 md 窗走
  `useShelfEnglishMarkdownNote`，与技术笔记窗同一套「页面在就复用页面状态、页面不在才自取」的口径。
  自取时列表索引同样读缓存（`@/utils/list-index-cache`，键 `english-review-notes`），命中就不再请求列表接口。

## 写操作的底线

1. **需要本机能力**（dev 与 preview 可写，纯静态托管只读）；
2. **必须校验路径**：禁路径穿越（`..`、绝对路径、多余层级），禁写 `categories.json` 与目录说明文件；
   路径口径与记录仓库的 `check_note.py` 一致——只认 `<category>/<category>-<slug>.md`，目录名必须等于
   文件名前缀（**归档 `archived/` 除外**：只校验形态，文件名前缀仍须是已声明分类），分类键小写字母、
   slug 只用小写 ASCII 字母 / 数字 / 连字符。中文 slug 在源仓库写入时
   就被拒收，这里不再放行，否则预览层会比数据源头更宽容，等于替源仓库藏缺陷；
3. **正文交给记录仓库的笔记脚本落盘与校验**（`python3 skills/english-notes/scripts/note.py write
   --file notes/<name> --content-file <临时草稿> --expected-sha256 <原文哈希>`，cwd 是记录仓库根目录）：
   前端对进入编辑时的原文按 UTF-8 计算 SHA-256，PUT 必传 `expectedSha256`。脚本在锁内发现文件
   已变化或消失时以 3 退出并返回 `ECONFLICT`，接口回 409，保留草稿且不提交。
   脚本在 `notes/.notes.lock` 排他锁内先原子写入候选正文、再跑 `check_note.py`，
   **校验不过立刻回滚成保存前的正文**并把 `check.issues` 返回（退出码 1）——本项目只把问题行拼成一句
   `笔记校验未通过，已撤销保存。第 N 行：…` 回给页面，**不自己写 md、也不自己判断格式**。
   校验器不可用时脚本照写并回 `note_status: unverified`；
4. 写入成功后由同一个中间件把该文件提交到 `learn-english`：只 stage 这一个文件，提交信息半固定为
   `docs(notes): 手动编辑 <文件名去扩展名>` + 固定正文「通过 my-dashboard 的 Markdown 预览弹窗保存」；
5. 内容无变化时不产生空提交；提交失败不阻断保存，原因回传到 header 的保存状态提示（红色文案）。

## 删除一篇笔记：调记录仓库的脚本，再提交并推送

`DELETE /api/english/notes?name=…`（前端按 `isLocalCapable()` 展示入口）。
`mode` 决定这次删哪一边：没带 / 带别的值 = 两边都删，`markdown` = 只删 md、记录留在库里，
`record` = 只删记录、md 留作练习材料。页面删除确认层的两个 checkbox（Markdown / Record，默认只勾
Markdown）就是这三条路的入口，一项都没勾时删除按钮不可点。

**确认层的形态跟着摘要里的 `recordId` 走**（`utils/delete-note.ts` 的 `createNoteRemove`）：
笔记与记录成对时给两个 checkbox；`recordId` 为空时这一篇只有原文可删，勾选整块不出现，确认后直接按
`markdown` 删，说明换成「只删原文，不进复习计划，删掉也不会重新生成」。后者就是
`notes/english-output-practice/` 的过程记录——它们没有「基础信息」表、不进复习库，套用
「学习状态保留、笔记会重新生成」那两句就是假话。前端只读摘要，不扫正文判断有没有记录。

md 与它的学习记录两半都在记录仓库里，所以**删除动作交给记录仓库自己的脚本**
（`python3 skills/english-teaching/scripts/learning_records.py delete-note --note notes/<name>`，
cwd 是记录仓库根目录；`mode=markdown` 加 `--keep-record`、`mode=record` 加 `--keep-note`，两个开关
一起写等于什么都不删、脚本直接报错）。本项目不实现删除，只做三件事：

| 步骤 | 谁做 | 失败时 |
| --- | --- | --- |
| 1 | 先按笔记路径规则校验 `name`（`isNoteName`），再由 `english-notes-delete.ts` 拼命令、跑脚本（上限 30s）、把 stdout 的 JSON 收敛成 `{ noteDeleted, record, recordError, recordKept }` 并核对脚本回显的路径 | 抛错给前端，后面不执行；路由把原因翻成中文（脚本原文是英文）；脚本卡在 `.records.lock` 上超时会被掐断并提示稍后重试 |
| 2 | 脚本自己：校验路径 → 按开关删 md / 删那条记录 / 两边都删 | 两边都删时 md 已删、记录没删成，脚本回 `record_error` 而不是退出，本项目原样带给页面（`recordError`）；只删记录时找不到记录（或记录 ID 不属于这篇笔记）直接失败，不让一次「只删记录」白按 |
| 3 | `english-notes-commit.ts`：`git add` 这次真正改了的文件 → `git commit`（删了 md 时 `docs(notes): 删除 <文件名去扩展名>`，只删记录时 `docs(records): 删除 <文件名去扩展名> 的学习记录`）→ `git push` | 提交 / 推送失败不阻断删除，原因回传前端 |

- **为什么不在本项目改记录 JSON**：记录写入有它自己的规矩（文件锁、`revision` 加一、未掌握 / 已掌握
  拆分、原子替换），复制一份写回逻辑必然和源仓库漂移；脚本是源仓库唯一允许改 `learning-records/*.json`
  的口子。契约（输出字段、路径校验、错 ID 不误删别人知识点）写在源仓库 `README.md` 的
  「删除记录与笔记」；
- **只提交脚本报出来的那份记录文件**：`record.file` 由脚本给（`learning-records/<category>.json` 或
  `mastered-learning-records/<category>.json`），本项目不再自己判断记录落在哪一侧；
- **推送只在删除流程里做**：手动保存仍旧只提交、不替用户推；删除一次改动 md 与记录两处，删完推上去远端
  才不会留着一篇已经不存在的笔记。没配上游分支时跳过推送并说明原因，不算失败；
- **前端只拿到「这边删没删 / 那边留没留 / 提交 hash / 推送失败原因」**，据此给一条提示（已删除 + 已提交 + 是否推送成功），
  不把中间状态改成一句「已删除」；
- **`record_kept` 与 `record_error` 不是一回事**：`mode=markdown` 时脚本回 `record_kept: true`
  （确实有一条本来会被删掉的记录被留下；没有记录 ID 的笔记回 `false`），这时不校验 ID、也不给
  `record_error`；`record_error` 只表示「本想删但没删成」。页面按这两个字段分别说「记录已保留」与「记录删除失败」；
- 提交带 pathspec，只提交这次真正改了的文件（只删记录时 md 不进 pathspec），不捎上仓库里其它预暂存改动；
- **失败原因要说中文**：脚本用 argparse 报错（`note does not exist: …` / `cannot read note categories …`），
  `deleteFailureMessage` 按原因归类成「这篇笔记已经不在了」「读不到笔记分类清单，已拒绝删除」等，
  认不出的保留原文并加「删除失败：」前缀，不把英文句子直接丢给页面。

## 归档 / 取消归档：只挪位置、不改名，再提交（不推送）

`PATCH /api/english/notes`（仅本机宿主，body `{ name, mastered }`，两个方向共用这一条）。
预览弹窗 header 的「归档」勾选框点一下先弹自己的二次确认（`NotePreviewModal` 里的
`ConfirmModal`），确认后才发这一条请求；方向和勾选框现在的状态反过来——勾上就是归档，
再取消勾选就是把这一篇挪回原分类目录。

| 步骤 | 谁做 | 失败时 |
| --- | --- | --- |
| 1 | 路由先按笔记路径规则校验 `name`（`isNoteName`）与布尔 `mastered`；已经是要的那个状态的直接回 `moved: false`，不跑脚本 | 抛错给前端，400 + 中文原因 |
| 2 | `english-notes-mastery.ts` 跑 `note.py master`（归档）或 `note.py restore`（取消归档），`--file notes/<name>`（cwd 是记录仓库根目录，上限 15s），解析 stdout 的 JSON 并核对回显路径：归档应是 `notes/archived/<同名文件>`，取消应是 `notes/<原分类目录>/<同名文件>` | 抛错；脚本的英文原因经 `masteryFailureMessage` 按方向翻成中文 |
| 3 | `english-notes-commit.ts` 的 `commitNoteMastery(…, mastered)`：`git add` 旧路径 + 新路径 → `docs(notes): 归档 <文件名去扩展名>` / `docs(notes): 取消归档 <文件名去扩展名>` → 取短 hash | 提交失败不阻断挪动，原因回传页面（提示走橙色） |

- **挪文件归记录仓库的脚本**：`note_store.set_mastered` 在 `.notes.lock` 内 `os.replace` 并 fsync 两个目录，
  目标位置已有同名文件时拒绝——本项目不自己 `mv`，也不判断「归档里有没有重名」；
- **不改名、不改分类前缀**：`archived/errors-a.md` 仍是 `errors` 分类，记录与复习索引都按原 ID 命中，
  所以列表摘要除了路径与 `mastered` 之外什么都没变；取消归档也按这个前缀挪回原分类目录，
  所以「原位置」不需要额外记——文件名前缀就写着它；
- **不推送**：与手动保存同一条口径，只有删除流程会 `git push`；
- **页面怎么用这个结果**：成功后关预览、清掉这一篇的正文缓存与架条目、让列表静默重取一次
  （路径变了，按名对不上旧摘要）；失败保留确认层与正文，红色通知说明原因。

标题被未闭合的折叠块吞掉、字段缺失、模板写歪这类现象，**根因在 md 正文**：

1. 先定位到 `../learn-english` 的具体文件与行号，说清怎么改；
2. 由 md（或 `check_note.py` 这类校验）修掉；
3. **不要**顺手在 `MarkdownPreviewModal` / `OutlineNav` 里加「兼容畸形数据」的兜底——兜底会把数据缺陷
   藏起来，还会被后来者当成正常契约。

判据：把那段 md 改成正确形态后现象是否消失，消失即修数据。通用原则见 `best-react-code` 的
《先判根因归属》。
