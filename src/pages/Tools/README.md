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
- **路由**：`server/tools/tools.ts`——`GET /api/tools` 读清单，`POST /api/tools/:id/run` 触发（回 202
  与运行记录，另一条在跑回 409），`GET /api/tools/runs/:runId` 读进度，`GET /api/tools/:id/last-run`
  读最近一次，`GET /api/tools/:id/icon` 取卡片图标。只校验同源，不走 agent 令牌。
- **图标**：`server/tools/icon.ts` 把注册表里 `iconPath` 指向的 1024 PNG 整份回给页面（带 ETag，
  没改只回 304）。图标跟着被操作 App 的仓库走，不在 dashboard 里存副本。
- **页面**：`hooks/useTools` 取清单；`hooks/useToolRuns` 触发与轮询（状态在页面这一层，
  所以关掉弹窗命令照跑、卡片上的安装按钮继续转圈）；`ToolCard` 是白卡（左上角 52px 大图标——
  有 `iconUrl` 就满铺 App 成品图标、没有则用分组图标兜底，图标右边是标题、与图标顶边对齐，
  下面是说明与上次结果一行——还没跑过的命令不显示这一行，右上角两颗动作：日志在左、安装在右）；`ToolRunModal` 是日志弹窗
  （状态徽标、失败原因、`RunLog` 里的输出，底部只有一颗「关闭」）。
  分组标签与分组图标在 `constants.ts`。

## 交互口径

- 点卡片正文或右上角安装按钮：触发安装并打开「安装进度」弹窗，日志跟着输出追加并贴底
  （滚上去看历史时不再追）。
- 关掉弹窗不中断：进度照常轮询，安装按钮继续转圈，重新打开还是同一份日志。
- 点右上角日志按钮：看这条命令最近一次运行的日志（内存里没有就去后端补读；还没跑过给空态）。
- 弹窗底部只有「关闭」一颗按钮——重跑回卡片点，不在日志窗里重复放动作。

## 扩展口径

- 新增一个可执行动作：在注册表加一条，填 `id` / `group` / `title` / `description` / `platform` / `cwd` /
  `command` / `args`。新分组要在 `constants.ts` 的 `GROUP_LABELS` 与 `GROUP_ICONS` 各补一条。
- 想让卡片显示被操作 App 的图标：给这条命令补 `iconPath`（指向 App asset 里的 1024 PNG，写绝对路径），
  清单里的 `iconUrl` 会自动带出来；不填就退回分组图标。
- 仅 macOS 链路的命令把 `platform` 标 `darwin`，非 macOS 本机上安装入口禁用并在状态行说明，
  日志仍可看。
- 命令是本机动作：后端进程继承登录用户上下文；签名类动作在受限执行环境可能报钥匙串错误，
  结果由回包带回，页面如实展示。
