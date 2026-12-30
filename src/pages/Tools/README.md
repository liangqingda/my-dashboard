# 工具页

集中放置一次性命令入口：点一下就执行的工具动作（装真机、跑构建等）。命令跑完即退出，
非常驻服务，状态跟踪与服务页（启停长驻进程）分开。

## 结构

- **注册表**：`server/tools/registry.ts` 持有每条命令的目标、可执行文件与工作目录；
  新增命令往 `TOOL_REGISTRY` 补一条，页面分组自动带出。命令参数不来自请求体。
- **执行层**：`server/tools/runner.ts` 起子进程，边跑边把输出通过回调流出去，
  超时先 SIGTERM 再 SIGKILL；它只管进程本身，不记「谁在跑」。
- **运行记录**：`server/tools/runs.ts` 持有「正在跑的那条」与每条命令最近一次记录。
  触发只负责起进程并立刻回一条记录（状态 `running`），进度由前端按运行 id 轮询；
  跑完把最后一条写到仓库外的 `~/.config/my-dashboard/tool-runs/<命令 id>.json`，
  后端重启后「最近一次日志」还能翻到上次的输出。全局单飞，同一时刻只跑一条。
- **签名授权**：`server/tools/signing.ts` 收下页面给的登录钥匙串密码，先 `security unlock-keychain`
  解锁钥匙串、再 `set-key-partition-list` 把 `apple-tool:,apple:,codesign:` 补进签名私钥的分区列表。
  起因是签名要读登录钥匙串里的开发者私钥，分区列表里没有 `apple:` 时 `securityd` 每次访问都会弹
  macOS 系统窗要密码（点「允许」只对当次有效）；补上之后 codesign 不再问人，页面就能把密码收在站内。
  密码只经环境变量下发（不进 `argv`，`ps` 看不到），不写盘、不进运行日志。
- **授权标记**：补过的分区列表留在钥匙串条目上，所以授权只值得做一次——成了就往仓库外记一笔
  `~/.config/my-dashboard/signing.json`（只有时间戳、没有密码），清单里的 `keychainAuthorized`
  据此回给页面，之后点安装直接起进程、不再问密码。标记丢了或系统窗又冒出来，卡片上的
  「重新授权签名」按钮再走一遍授权、顺手刷新标记。
- **路由**：`server/tools/tools.ts`——`GET /api/tools` 读清单，`POST /api/tools/:id/run` 触发（回 202
  与运行记录，另一条在跑回 409；`needsKeychain` 的命令没授权过时要请求体里的 `keychainPassword`，
  先授权再起进程，密码缺了回 400、不对回 401，授权成了顺带写标记；带着密码请求则重新授权一遍），
  `POST /api/tools/:id/keychain` 只补授权、不起进程（回 `{ keychainAuthorized: true }`，
  密码缺了回 400、不对回 401，业务码同样是 `KEYCHAIN_PASSWORD`），
  `GET /api/tools/runs/:runId` 读进度，`GET /api/tools/:id/last-run` 读最近一次，
  `GET /api/tools/:id/icon` 取卡片图标。只校验同源，不走 agent 令牌。
- **图标**：`server/tools/icon.ts` 把注册表里 `iconPath` 指向的 1024 PNG 整份回给页面（带 ETag，
  没改只回 304）。图标跟着被操作 App 的仓库走，不在 dashboard 里存副本。
- **页面**：`hooks/useTools` 取清单；`hooks/useToolRuns` 触发与轮询（状态在页面这一层，
  所以关掉弹窗命令照跑、卡片上的安装按钮继续转圈）；`ToolCard` 是白卡（左上角 52px 大图标——
  有 `iconUrl` 就满铺 App 成品图标、没有则用分组图标兜底，图标右边是标题、与图标顶边对齐，
  标题下面一行「最近一次运行的时间 + 阶段徽标」（成功 / 失败 / 进行中，不加前缀文案），再下面是说明——
  还没跑过的命令不显示这一行，右上角动作：日志、安装，签名类命令最左边多一颗「重新授权签名」；
  `SigningAuthModal` 是授权窗（`ConfirmModal` + 密码框，`FreeInput type="password"` 自带眼睛按钮；
  确认按钮文案按用途取「授权并安装」或「授权」；失败原因留在窗里就地重输）；
  `ToolRunModal` 是日志弹窗（状态徽标、失败原因、`RunLog` 里的输出，底部只有一颗「关闭」）。
  分组标签与分组图标在 `constants.ts`。
- **骨架**：页面走 `MenuContentLayout` 的 `fill`（整页高度固定占满视口，只有内部子区域滚），
  凹槽 `.board` 用 `flex: 1 1 auto` 吃掉标题以下的剩余高度、`overflow-y: auto` 自己滚——
  只挂一条命令时凹槽底边也落在页面底上，不会缩成贴着内容的矮块。

## 交互口径

- 点卡片正文或右上角安装按钮：触发安装并打开「安装进度」弹窗，日志跟着输出追加并贴底
  （滚上去看历史时不再追）。还在跑时日志末尾跟三点呼吸，表示在执行而不是卡住；
  xcodegen 那几行 `No "…" settings found` 属噪声，已在 documents-app 的 `bin/gen` 里滤掉，不在这里兜。
- 签名类命令（`needsKeychain`）只在还没授权过时先开「授权签名」窗收一次登录密码：开启即聚焦输入框，
  输完直接回车（等同点「授权并安装」）；确认后后端拿它解锁钥匙串、给 codesign 补上授权，
  成了才起进程，再关授权窗开进度弹窗。密码不对留在授权窗里就地重输；
  其它触发失败（另一条在跑、网络不通）收回窗子弹提示。
- 授权过一次之后点安装直接起进程（不问密码）；系统窗又冒出来时点卡片上的「重新授权签名」，
  这扇窗只补授权、不起进程，成功弹一条「签名授权已更新」。
- 关掉弹窗不中断：进度照常轮询，安装按钮继续转圈，重新打开还是同一份日志。
- 点右上角日志按钮：看这条命令最近一次运行的日志（内存里没有就去后端补读；还没跑过给空态）。
- 弹窗底部只有「关闭」一颗按钮——重跑回卡片点，不在日志窗里重复放动作。

## 扩展口径

- 新增一个可执行动作：在注册表加一条，填 `id` / `group` / `title` / `description` / `platform` / `cwd` /
  `command` / `args` / `needsKeychain`。新分组要在 `constants.ts` 的 `GROUP_LABELS` 与 `GROUP_ICONS` 各补一条。
- 命令要签名的（要读登录钥匙串里的私钥）把 `needsKeychain` 标 `true`：页面在没授权过时先收密码，
  后端先授权再起进程，免得 macOS 弹系统窗等人输密码；授权一次后标记就在，不再反复问。
- 想让卡片显示被操作 App 的图标：给这条命令补 `iconPath`（指向 App asset 里的 1024 PNG，写绝对路径），
  清单里的 `iconUrl` 会自动带出来；不填就退回分组图标。
- 仅 macOS 链路的命令把 `platform` 标 `darwin`，非 macOS 本机上安装入口禁用并在状态行说明，
  日志仍可看。
- 命令是本机动作：后端进程继承登录用户上下文；签名类动作在受限执行环境可能报钥匙串错误，
  结果由回包带回，页面如实展示。
