# AGENTS.md

`my-dashboard` 的**唯一**协作入口：所有 agent 都读这份（Claude Code 通过根目录的 `CLAUDE.md`
软链读同一份内容）。本文件只放**必须照做、不许自行发挥**的条目和**细则索引**；
细则按主题分散在 `docs/` 与该功能 / 组件目录的 `README.md`，碰到相关改动先读对应文件，不要凭印象。运行与脚本见 `README.md`。

## 改到这些地方，先读对应细则

| 场景 | 读 |
| --- | --- |
| 写 / 改 / 审 React 代码：分层、公共化、依赖、渲染与内存预算、两轮自检、UI 交互与加载态 | `best-react-code` / `best-ui-interactions` |
| 设计新界面或进行重大视觉改版，涉及配色、排版、视觉层级与整体风格 | `frontend-design` |
| 新增 / 改名或改路由 / 改菜单页，动 `MenuContentLayout`、页面标题与内边距、页面呈现；想新提一层 layout 包页面骨架；或动路由懒加载、第三方库分包、构建产物托管与缓存头、版本提示 | `docs/pages.md` / `docs/bundling.md` |
| 新增 / 调整加载态：首屏骨架、遮罩、居中转圈、条目级小转圈，或想写「正在读取…」这类占位文案 | `best-ui-interactions`（加载态一节） / `docs/loading-states.md` |
| 新增 / 拆分文件、决定函数 / 类型 / 常量放哪、import 分组；给变量 / 类型 / 回调 / 常量起名或改名 | `docs/code-splitting.md` / `best-naming` / `docs/naming.md` |
| 想写一段「好像别处也有」的工具函数（错误文案、时间、class、复制） | `docs/shared-utils.md` |
| 想新装一个依赖，或想自己写一段「社区 / `@mantine/hooks` 好像也有」的函数、hook | `best-dependencies` / `docs/dependencies.md` |
| 新写任何 UI（含动画、过渡、入场退场、`transitionProps`）：直接用组件库还是封 `FreeXxx`、公共组件放哪个分类目录、业务表格 / 弹窗怎么落；或新增 / 改网格、列表、缩略图、视频 / 图片预览、逐条毛玻璃 | `docs/ui-components.md` / `best-ui-interactions`（动效一节） / `docs/motion.md` / `docs/memory.md` |
| 使用 Badge 或自写 tag、调整徽标 / tag 的底色与语义色（浅底深字、variant 取舍）；改网格瓦片末行的状态徽标（`GridTile` 统一渲染的 Badge） | `docs/badge.md` |
| 给弹窗接「收起到置物架」、改置物架停靠 / 动画 / 层级、新增 / 改右下角悬浮按钮、新增可收起窗口类别 | `src/shelf/README.md` |
| 改全站设置（毛玻璃浓度、网站背景、收架按钮口径、预览续读 / 续播）、动顶栏设置入口 | `src/settings/README.md` / `src/layouts/SystemSettings/README.md` |
| 想抽公共 / 判一段 UI 与逻辑各自该不该提、提到哪一层（整块、只提 UI 壳、只提逻辑），或判两段「看着像」的东西该不该合成一个 | `best-reuse-boundaries` / `docs/reuse-boundaries.md` |
| 新建或改造任何 Markdown / 文档预览，动弹窗排版 / 标题导航 / 全屏 / header 操作 | `src/components/modals/MarkdownPreviewModal/README.md` |
| 新建或改造某类文档的编辑器、改块解析与回写、跑 `pnpm check:md` | `best-markdown-editing` / `docs/markdown-editing.md` |
| 新建或修改规范、判一条规则该落 `docs/` 还是某处 README、记经验 | `best-docs` / `docs/doc-writing.md` |
| 新增或调整服务端模块、接口挂载、数据写入、能力判定、dev / preview 或构建快照 | `best-nodejs-code` / `docs/code-splitting.md` / `docs/local-capability.md` |
| 编写、修改或审查 PostgreSQL 查询、表结构、索引、迁移、权限、事务或数据库访问，诊断数据库性能 | `best-postgres-practices` |
| 新增或修改目标仓库能力、跨仓读写、自动提交、笔记数据修源头 | `docs/local-repo-data.md` |
| 英语笔记与知识库、技术笔记、公考数据，按涉及的业务选读 | `src/pages/EnglishReviewNotes/README.md` / `src/tech/README.md` / `src/pages/GovJobNotes/README.md` |
| 新增或修改本机目录浏览、文件操作、媒体接口与磁盘管理 | `src/pages/Files/README.md` |
| 收尾 / 提交 / 交付前 | `docs/self-check.md` |
| 自审 / 开发中遇到工具兜不住、容易返工的常见小坑，对照已积累条目修复并补记 | `docs/lessons.md`（收录判据见 `best-docs`「经验记录」） |

## 硬约束速览

上表中以 Skill 名称引用的规则须在对应场景开始前加载。优先使用宿主发现的 Skill；
宿主未发现时，从 `/Users/lqd/projects/ai-skills/<skill-name>/SKILL.md` 读取，并按其目录解析引用文件。

1. 页面只做数据拼装和状态编排。代码按五维就近拆分，真正跨页面复用的才上提。一个 `index.tsx` 只放一个组件，不嵌套 `components/`。
2. 同类逻辑与 UI 只保留一份实现。新增前查公共入口，发现重复先合并再修。
3. UI 优先用 Mantine。全站唯一形态封装为 `FreeXxx`，业务表格和弹窗复用其样式、交互与键位。展示本地文件 / 笔记的「文件夹 + 条目 + 路径条」网格只有 `CollectionGrid` 一套，新页面直接用，不复制瓦片样式；网格里的一格只有 `GridTile`、一行路径只有 `PathTrail`，文件页与笔记页共用。
4. 服务状态只在进页面、重新可见、窗口聚焦或手动刷新时取数。仅在启动、部署或操作期间短暂按秒刷新，页面不自建定时轮询。
5. **前端 / 视觉改动默认不做浏览器实测**。仅在用户明确要求时启开发服务器做浏览器验证或截图。
6. 单人本地自用，路由、存储键和字段改名不兼容旧格式，不做重定向或迁移。保留本机 agent 旧进程在线热升级。
7. **提交是改动的一部分，不是聊完再做的一步**：源码改完、三条命令全绿即用 `pnpm ship -m "…" -- <本次文件…>` 提交推送，不攒到对话收尾；回「完成」前必须有本次文件已全部入库的 `git status --short` 证据。

## 维护入口与交付

- 行为变更同步文档。组件、hook、页面、功能模块的规格跟随目录里的 `README.md`；只有换一处仍成立的通用规则才进 `docs/`。
- 每次改入口时合并重复项，机器检查覆盖的细节留在工具里。新增文档同步上表，触发条件覆盖新建场景。引用规则用标题或文件名。
- 保持 `CLAUDE.md` 指向本文件的软链。入口上限 100 行，超限拆出细则。
- 按 `best-react-code` 自检两轮，发现问题直接改，交付时报告第二轮结果。
- 按 `docs/self-check.md` 跑 `pnpm typecheck`、`pnpm lint` 和最终的 `pnpm build`。改 agent、服务端或 Vite 时加跑 `pnpm test`。
- 提交与推送遵循 `~/AGENTS.md`。
