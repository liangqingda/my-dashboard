# 工具页

集中放置一次性命令入口：点一下就执行的工具动作（装真机、跑构建等）。命令跑完即退出，
非常驻服务，状态跟踪与服务页（启停长驻进程）分开。

## 结构

- **注册表**：`server/tools/registry.ts` 持有每条命令的目标、可执行文件与工作目录；
  新增命令往 `TOOL_REGISTRY` 补一条，页面分组自动带出。命令参数不来自请求体。
- **执行层**：`server/tools/runner.ts` 起子进程，收集尾部输出，超时先 SIGTERM 再 SIGKILL，
  回包带成功与否、耗时、退出码与尾部输出。
- **路由**：`server/tools/tools.ts`，`GET /api/tools` 读清单，`POST /api/tools/:id/run` 触发执行；
  只校验同源，不走 agent 令牌；全局单飞，同一时刻只跑一条。
- **页面**：`hooks/useTools` 取清单；`ToolCard` 是整块可点的命令卡片（标题、说明、平台标记与日志块）；分组标签在 `constants.ts`。

## 扩展口径

- 新增一个可执行动作：在注册表加一条，填 `id` / `group` / `title` / `description` / `platform` / `cwd` /
  `command` / `args`。新分组要在 `constants.ts` 的 `GROUP_LABELS` 补展示名。
- 仅 macOS 链路的命令把 `platform` 标 `darwin`，非 macOS 本机上卡片置灰并给提示。
- 命令是本机动作：后端进程继承登录用户上下文；签名类动作在受限执行环境可能报钥匙串错误，
  结果由回包带回，页面如实展示。
