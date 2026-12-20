# 改完代码的自检清单

**通用判据不在本文件**：两轮自检、Review 判据、异步收口、删能力删到底这些「需要判断、规则写不出来」
的约定，一律按 `best-react-code` 的《两轮自检》《Review 时的判据顺序》《副作用收口与异步竞态》
执行，这里不再复述——两处都写就是两处漂移。机器能判的规则由 `@liangqingda/eslint-config` 兜住。

本文件只写 **本项目特有的**：跑哪些命令、改到哪类目录要多跑什么、以及工具兜不住的项目事实。

## 1. 命令（必须全绿）

| 场景 | 命令 |
| --- | --- |
| 任何改动 | `pnpm typecheck` / `pnpm lint` / `pnpm build` |
| 动 `agent/`、`scripts/vite/`、`server/` 或 `vite.config.ts` | 再加 `pnpm test`（node 原生测试，不碰浏览器） |
| 用户明确要求浏览器验证 | `pnpm test:e2e`；默认不跑（见 `AGENTS.md`「前端 / 视觉改动默认不做浏览器实测」） |

三条命令分工不重叠：`pnpm build` 只跑 `vite build`，抓的是 rollup 层错误（模块路径、资源引用、
动态 import）；类型检查由同批的 `pnpm typecheck` 负责——`build` 里不再重复跑 `tsc`。

**`pnpm build` 不是可选项，且要放在改动最后一步**：站点由独立 Express 服务托管 `dist`
（`https://dashboard.com` → `127.0.0.1:4173`），只改源码不 build，用户看到的还是旧包——
哪怕提交、推送都完成了也一样。每次改动收尾、回复用户前都要跑一次，跑完再报结果。

`pnpm lint` = `eslint .` + `check-structure` + `check-scss` + `check-imports` + `check:md`。
布局 / 引用 / 命名 / 行数档位（`*.ts` 300、`*.tsx` 400、`types` 与 `constants` 600，注释不计）/ import 分组 / 禁裸 `eslint-disable` / 禁 `@ts-ignore`、
**越过 Free 层直连（`Modal` / `Table` / `TextInput` / `ActionIcon` / `Checkbox` / `Radio`）、分组段头归属（逐段铺行必须用 `GroupHeader`）、公共组件缺 `README.md`、
样式里自己写 `text-overflow: ellipsis`、业务层自己监听 `keydown`** 都由它拦，失败即不合规，别靠人眼看。

## 2. 两轮自检

按 skill《两轮自检》执行。本项目第二轮**额外**确认这几项：

- 改到行为 / 契约：对应的 `docs/` 是否同步，入口 `AGENTS.md` 是否仍只有硬约束与索引，没有该拆未拆的段落；
- 动到 `agent/`、`scripts/vite/`、`server/` 或 `vite.config.ts`：`pnpm test` 是否跟着跑过；
- 动到交互与布局（命中区、hover 与延迟、层叠与定位、键位归属）：按 `best-ui-interactions` 过一遍，
  静态检查兜不住、又不做浏览器实测的那部分只能靠这一遍；
- 新增静态底色 / 定位规则（固定列、玻璃层、选中底）：先做静态层叠核对——列出它命中哪些既有选择器、
  比一遍特异性，确认没压掉 `:hover` / `:active` / 选中 / 库状态类；这一项不起浏览器也能查，不等手测，
  命中区边界、动画时序这类静态判不出的才留作手测；
- 新增 / 改到网格、列表、缩略图或媒体预览：按 `docs/memory.md` 复核逐条成本（离屏是否卸载、
  缩略图档位、有没有新增逐片滤镜、新缓存有没有上限）；
- 旧路径 / 旧符号 / 旧路由 / 旧存储键 / 旧字段别名 / 已下线依赖：全仓 grep 是否还有残留；
- 回复里的第二轮结论必须带**可核对的证据**：重跑了哪几条命令、grep 了哪些词、把 diff 里哪几处
  当别人的代码重看过。**本项目加严，取代 skill《两轮自检》同条的「写清结果」口径**：无证据的
  「第二轮无新增问题」不算做过第二轮。

## 3. 异步回调的卸载 / 取消守卫

通用判据在 skill《副作用收口与异步竞态》，这里只写本项目的落点与现成工具：

- **会被新请求顶替的读盘**（切目录、换目标、换层）→ `requestId` 序号或 `AbortController` 让旧请求
  作废，迟到响应按序号 / `signal.aborted` 挡掉；被主动取消的 `AbortError` 不算失败。
- **一次性写操作**（确认删除 / 卸载 / 设墙纸 / 推出盘 / 改名 / 移动）→ 没有下一次请求顶替，用
  `@/hooks/useMounted` 的挂载标记：异步回调落状态、弹通知前先判 `mounted.current`，卸载后的迟到响应
  不再 `setState`；`finally` 里复位 loading 同样先判挂载。
- **effect 里发起的请求** → 清理函数里 `controller.abort()`，并让旧结果按序号 / 信号忽略。
- 判完再写：`await` / `.then` 之后每一处 `setState`、`notify`（弹提示）、回调外传，都要确认要么
  有取消收口、要么有挂载守卫；新增异步 hook 时先查 `useFilesDir` / `useAppUninstall` 的先例，不另造
  一套标记口径。

## 4. 本项目容易返工的几条

- 拆文件时手写样式容易丢声明：拆 `index.scss` 要从原文按块搬，只改选择器名。
- **「塞不进去」不是例外，是 Free 层缺档位**：某个外壳位置只收得下一个节点、某个场景要特定尺寸时，
  正确动作是给 Free 组件加一档能力（插槽 / 尺寸 / `tooltip="none"` 这类开关），不是在外壳里抄一份外观。
  例外只留给「本来就不是这一类」的对象，并且要同时进 `check-structure` 白名单与 `docs/ui-components.md`。
  （示例：`Popover.Target` 要单个元素、某处要 26px 尺寸。）
- **同一操作在多处都要用时，键位与 tooltip 标注必须在同一次改动里一起上提**：只加按钮不挂键，
  `check-structure` 看不出来（示例：复制走 `copy`、删除走 `onRequestDelete`、翻篇走 `nav`）。
  通用判据见 skill《UI 分层与唯一入口》，本项目具体入口写在各组件 `README.md`。
- **删掉一个能力＝把它删到底**：通用判据见 skill；本项目额外查旧路由 / 旧存储键 / 旧字段别名 /
  `dependencies`，入口、实现、类型、测试、依赖、`docs/` 契约段落与专属注释必须同一次消失。

## 5. 前端 / 视觉改动

默认不做浏览器实测（口径见 `AGENTS.md` 硬约束「前端 / 视觉改动默认不做浏览器实测」），
本项目的命令就是 `pnpm typecheck` / `pnpm lint` / `pnpm build`。

## 6. 丢弃 / 还原改动前（高危）

工作区长期挂着一批未提交的既有改动，整目录 / 整文件回退会把它们一并覆盖且不可找回。任何丢弃动作按下面顺序：

1. **先盘点**：`git status --short` + `git diff --stat` 列清全部未提交改动，逐文件 `git diff -- <file>` 确认归属——哪些是本次要改的，哪些是既有、必须保留的。没有这份盘点，禁止执行丢弃动作。
2. **限制粒度**：禁止 `git checkout HEAD -- <目录>` / `git restore .` 这类目录或通配批量回退；撤销优先用 Edit 逐处改回（按 hunk）。只有整文件都要丢弃时才允许整文件还原，且还原前已看过该文件完整 diff。
3. **先留兜底**：确需丢弃前先 `git stash push -m "撤销前备份 <说明>"`，或把 `git diff` 存成临时 `.patch`；确认撤销结果正确、该保留的改动都还在，再清 stash。未暂存未提交的改动被 `checkout` / `restore` 后不可找回。
4. **回退后复核**：被误伤的既有改动（如已确认过的列宽、展开态、省略口径）靠 `git diff` 与产物 grep 逐项点回来，不凭印象说「已恢复」。

## 7. 提交与推送（交付门禁）

**提交属于本次改动的一部分，不是对话收尾的仪式**：源码改完、第 1 节的三条命令全绿之后立刻提交，
不攒到「最后回复前」。这样即便之后被追问十轮，最多是追加提交，「改完却没进版本库」没有发生的条件。

1. **每次改完就提交**：一次交付恰好一次提交，只含本次改动；多轮纠偏里每恢复一次就提交一次，不合并到结尾补提交。
2. **走 `pnpm ship`，不手敲 git**：`pnpm ship -m "feat(xxx): 说明" -- <本次改动的文件…>`
   依次跑 `typecheck` → `lint` → `build` → `git add` 指定文件 → 校验暂存区只含这份清单 → commit → push，
   最后打印 commit hash 与剩余未提交改动。任何一步失败即中断，不留下「已 add 未提交」的中间态；
   清单外的文件一律不 add，工作区其余既有改动原样保留。
3. **交付前必须有 `git status --short` 证据**：本次改动的文件必须不在输出里（=已入库）；
   输出里只剩与本次无关的既有改动才正常。没有这条证据，不许在回复里说「完成」。
4. **回复里报告 commit hash 与推送结果**（全局 `~/AGENTS.md` 已要求，这里是落点）；推送失败或存在
   其它未推送提交时如实说明，不隐瞒。

提交内容本身另守三条：

- `git status` + `git diff --stat`：只含本次改动，不夹带无关文件或整文件格式化。
- 改了约定或行为：同一次提交里同步 `docs/` 与入口 `AGENTS.md`（只加速览 / 索引，细则进
  `docs/`）；`CLAUDE.md` 是软链，不要往里写内容。
- 裸 `eslint-disable`、失效 disable、`@ts-ignore`、`console.log` 从
  `@liangqingda/eslint-config@1.6.0` 起都由 lint 拦下，不用人工再查一遍。

## 8. 改共享包（eslint-config / tsconfig）

本项目依赖的是**发布版本**（版本见 `package.json`，registry 为 `npm.pkg.github.com`），改共享包源码对本地
lint 无效。要让规则真的生效，按顺序做完这一组：

1. 在共享包仓库改源码 + 补测试（`pnpm test`）；
2. 同步该仓库 `docs/`（它自己的 `AGENTS.md` 要求文档随代码走）；
3. `package.json` 升版本 → `npm publish` → 推送源码；
4. 回到本项目升依赖 → `pnpm install` → `pnpm lint`，把新规则报出的存量问题当场改掉；
5. 确认 `node_modules/.bin/liangqingda-*` 跑的是新版本（输出文案 / 版本号变化），再提交。

只改共享包源码不升版本，是最容易「以为生效了其实没有」的静默失败。
