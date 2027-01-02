# 工具页

集中放置一次性命令入口：点一下就执行的工具动作（装真机、跑构建等）。命令跑完即退出，
非常驻服务，状态跟踪与服务页（启停长驻进程）分开。

## 结构

- **注册表**：`server/tools/registry.ts` 持有每条命令的目标、可执行文件与工作目录；
  新增命令往 `TOOL_REGISTRY` 补一条，页面分组自动带出。命令参数不来自请求体——
  唯一让请求体选的是一段的目标（`targets` 里的 id），参数照样按 id 从表里取。
- **安装段**：命令可以带一组 `targets`（iOS / iPadOS / macOS 这类「装到哪一段」），
  每段自带 `args`。页面照它画分段控件、触发时回传选中的 id；后端 `resolveToolArgs` 认这一档
  才换成那段的参数，认不出回 400。没点段（或命令没有段）就按注册表那份跑。
- **执行层**：`server/tools/runner.ts` 起子进程，边跑边把输出通过回调流出去，
  超时先 SIGTERM 再 SIGKILL；它只管进程本身，不记「谁在跑」。
- **运行记录**：`server/tools/runs.ts` 持有「正在跑的那条」与每条命令最近一次记录。
  触发只负责起进程并立刻回一条记录（状态 `running`），进度由前端按运行 id 轮询；
  跑完把最后一条写到仓库外的 `~/.config/my-dashboard/tool-runs/<命令 id>.json`，
  后端重启后「最近一次日志」还能翻到上次的输出。全局单飞，同一时刻只跑一条。
- **签名授权**：`server/tools/signing.ts` 管两件事——把授权办好、判断现在还用不用再办。
  办好＝收下页面给的登录钥匙串密码，先 `security unlock-keychain` 解锁钥匙串、再 `set-key-partition-list`
  把 `apple-tool:,apple:,codesign:` 补进签名私钥的分区列表。起因是签名要读登录钥匙串里的开发者私钥，
  分区列表里没有 `apple:` 时 `securityd` 每次访问都会弹 macOS 系统窗要密码（点「允许」只对当次有效）；
  补进分区列表这一步是持久的，办过一次 codesign 就不再问人。
  所以密码只收一次：办成后把「为哪几个签名身份办过」记到仓库外的
  `~/.config/my-dashboard/signing-auth.json`（目录 0700、文件 0600），以后 `inspectSigning` 查一句就好——
  钥匙串解锁着（`security show-keychain-info` 回 0）、这几个身份现在都还在，就直接起进程；
  钥匙串锁上了（`locked`）或换了开发者证书、还没为当前身份办过（`unauthorized`），才重收一次密码。
  密码只经环境变量下发（不进 `argv`，`ps` 看不到），不写盘、不进运行日志；落盘的只有身份 SHA-1。
- **路由**：`server/tools/tools.ts`——`GET /api/tools` 读清单（顺手查一次授权状态，写进每条的 `keychainReady`），
  `POST /api/tools/:id/run` 触发（回 202 与运行记录，另一条在跑回 409；请求体只带两样可选的：
  `needsKeychain` 的命令读 `keychainPassword`，**不给密码就按 `inspectSigning` 判**——授权还在就直接装，
  还差一次才回 400 让页面收密码；给了密码先授权，密码不对回 401，业务码都是 `KEYCHAIN_PASSWORD`；
  带段的命令读 `target` 选段，认不出回 400），`GET /api/tools/runs/:runId` 读进度，
  `GET /api/tools/:id/last-run` 读最近一次，`GET /api/tools/:id/icon` 取卡片图标。只校验同源，不走 agent 令牌。
- **图标**：`server/tools/icon.ts` 把注册表里 `iconPath` 指向的 1024 PNG 整份回给页面（带 ETag，
  没改只回 304）。图标跟着被操作 App 的仓库走，不在 dashboard 里存副本。
- **页面**：`hooks/useTools` 取清单；`hooks/useToolRuns` 触发与轮询（状态在页面这一层，
  所以关掉弹窗命令照跑、卡片上的安装按钮继续转圈）；`ToolCard` 是白卡（左上角 52px 大图标——
  有 `iconUrl` 就满铺 App 成品图标、没有则用分组图标兜底，图标右边是标题、与图标顶边对齐，
  标题下面一行「产物包体积 + 最近一次运行的时间」，再下面是说明——
  还没跑过的命令不显示这一行，右上角两颗动作：日志在左、安装在右，安装那颗的 tip 会点出几段）；`SigningAuthModal` 是授权窗
  （`ConfirmModal` + 「安装到」分段 + 密码框：先选段、再输密码；分段与设置面板同一档形态
  （`FreePanelField` + `SegmentedControl size="xs" fullWidth`），没有段就不画这一行；
  密码框 `FreeInput type="password"` 自带眼睛按钮；失败原因留在窗里就地重输，
  窗口最上面那句 `notice` 是「这次为什么要密码」——点下去被后端拒回来时带的那句话）；
  `ToolRunModal` 是日志弹窗（状态徽标、失败原因、`RunLog` 里的输出，底部只有一颗「关闭」）。
  分组标签与分组图标在 `constants.ts`。
- **骨架**：页面走 `MenuContentLayout` 的 `fill`（整页高度固定占满视口，只有内部子区域滚），
  凹槽 `.board` 用 `flex: 1 1 auto` 吃掉标题以下的剩余高度、`overflow-y: auto` 自己滚——
  只挂一条命令时凹槽底边也落在页面底上，不会缩成贴着内容的矮块。

## 交互口径

- 点卡片正文或右上角安装按钮：触发安装并打开「安装进度」弹窗，日志跟着输出追加并贴底
  （滚上去看历史时不再追）。还在跑时日志末尾跟三点呼吸，表示在执行而不是卡住；
  xcodegen 那几行 `No "…" settings found` 属噪声，已在 documents-app 的 `bin/gen` 里滤掉，不在这里兜。
- 签名类命令（`needsKeychain`）的登录钥匙串授权只收一次：清单里 `keychainReady` 为 `true` 时点安装
  直接起进程、不再开窗；为 `false`（第一次、换了开发者证书、钥匙串锁着）才开「授权签名」窗——
  最上面一行「安装到」选段（有段的命令才有，默认第一段），下面收一次登录密码；开启即聚焦输入框，
  输完直接回车（等同点「授权并安装」，段取当时选中的那一档）；确认后后端先按段取参数，
  再拿密码解锁钥匙串、给 codesign 补上授权并记下身份，成了才起进程，再关授权窗开进度弹窗。
  办过之后页面重读一次清单，下次点安装就不再问了。密码不对留在授权窗里就地重输；
  其它触发失败（另一条在跑、网络不通、段对不上）收回窗子弹提示。
- 清单读完到点安装之间钥匙串锁上了、或授权失效了：后端回 `KEYCHAIN_PASSWORD`，页面就地开授权窗，
  窗口顶上那句 `notice` 用后端给的原因（「登录钥匙串锁着…」「这台机器还没给签名授权…」）说明这次为什么要密码。
- 授权窗每次都从空开始：点安装时给这扇窗换一个 `key`（`SigningView.session`）重挂一遍，
  上次输的密码、选的段都不带到下一次；窗里那套 `opened` 比较只负责关窗那一刻当场抹掉旧值。
- 关掉弹窗不中断：进度照常轮询，安装按钮继续转圈，重新打开还是同一份日志。
- 点右上角日志按钮：看这条命令最近一次运行的日志（内存里没有就去后端补读；还没跑过给空态）。
- 弹窗底部只有「关闭」一颗按钮——重跑回卡片点，不在日志窗里重复放动作。

## 扩展口径

- 新增一个可执行动作：在注册表加一条，填 `id` / `group` / `title` / `description` / `platform` / `cwd` /
  `command` / `args` / `needsKeychain`。新分组要在 `constants.ts` 的 `GROUP_LABELS` 与 `GROUP_ICONS` 各补一条。
- 命令要签名的（要读登录钥匙串里的私钥）把 `needsKeychain` 标 `true`：页面只在这台机器还没授权时
  收一次密码，后端先授权再起进程，免得 macOS 弹系统窗等人输密码；授权状态由 `signing.ts` 的
  `inspectSigning` 判，清单里的 `keychainReady` 就是它。要重收一次（比如换了开发者证书想让页面立刻
  再问），删掉 `~/.config/my-dashboard/signing-auth.json` 即可。
- 想让一条命令「装到哪一段」可选：给它补 `targets`（每段 `id` / `label` / `args`，顺序即控件顺序、
  第一段是默认），页面就在授权窗里多一行分段，后端按选中的 id 换那一份 `args`。
  段目前只在「授权签名」窗里给，所以只给签名类命令（`needsKeychain`）填；不签名的命令填了也照第一段跑。
  新增段只改注册表：参数留在表里，请求体只回传 id。
- 想让卡片显示被操作 App 的图标：给这条命令补 `iconPath`（指向 App asset 里的 1024 PNG，写绝对路径），
  清单里的 `iconUrl` 会自动带出来；不填就退回分组图标。
- 想让卡片显示产物包体积：给这条命令补 `appBundle`（相对 `cwd` 的产物包目录），清单请求时顺手统计
  包内 regular 文件总体积；包还没构建过时不显示这一段。
- 仅 macOS 链路的命令把 `platform` 标 `darwin`，非 macOS 本机上安装入口禁用并在状态行说明，
  日志仍可看。
- 命令是本机动作：后端进程继承登录用户上下文；签名类动作在受限执行环境可能报钥匙串错误，
  结果由回包带回，页面如实展示。
