#!/usr/bin/env bash
# 安装开机自启：本机 agent（8787）+ 生产构建页面（4173）。
# 80 端口转发由 scripts/install-port-forward.sh 单独装成系统守护进程。
# 装完会立刻拉起两个服务；重复执行等于覆盖重装。
set -euo pipefail

cd "$(dirname "$0")/.." || exit 1

# launchd 的 PATH 很干净，plist 里的 node 必须写绝对路径
NODE_BIN="$(ls -d /Users/lqd/.nvm/versions/node/*/bin/node 2>/dev/null | sort -V | tail -1)"
if [ ! -x "$NODE_BIN" ]; then
  NODE_BIN="$(command -v node)"
fi

LA="$HOME/Library/LaunchAgents"
UID_NUM="$(id -u)"
mkdir -p "$LA"

for name in agent preview; do
  sed "s|__NODE__|${NODE_BIN}|g" "scripts/com.mydashboard.${name}.plist" > "$LA/com.mydashboard.${name}.plist"
  launchctl bootout "gui/${UID_NUM}/com.mydashboard.${name}" 2>/dev/null || true
  # 刚 bootout 完立刻 bootstrap 会撞上「服务正在停止」并返回 EIO(5)，隔一拍再装
  sleep 1
  launchctl bootstrap "gui/${UID_NUM}" "$LA/com.mydashboard.${name}.plist"
  echo "已安装 gui/${UID_NUM}/com.mydashboard.${name}"
done

echo "node: ${NODE_BIN}"
echo "卸载：launchctl bootout gui/${UID_NUM}/com.mydashboard.{agent,preview}"