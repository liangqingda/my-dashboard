#!/usr/bin/env bash
# 以自定义域名托管构建产物：先 pnpm build，再 pnpm serve。
# 打开 https://dashboard.com 使用；域名靠 /etc/hosts 指向 127.0.0.1，
# 443 由 scripts/port-forward.mjs 转到 4173，80 一律 301 到 https。
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

# agent 的 AGENT_ALLOWED_ORIGINS 是整体替代默认白名单（不是追加），
# 所以默认的 3000 / 4173 要一并写上，再补上自定义域名（走 https，Origin 是 https://dashboard.com）。
export AGENT_ALLOWED_ORIGINS="http://localhost:3000,http://127.0.0.1:3000,http://[::1]:3000,http://localhost:4173,http://127.0.0.1:4173,https://dashboard.com,http://dashboard.com"

# 1) agent：已在监听就重启，确保它读到上面这份白名单
if lsof -iTCP:8787 -sTCP:LISTEN -n -P >/dev/null 2>&1; then
  node scripts/stop-local.mjs agent >/dev/null 2>&1
  sleep 0.5
fi
nohup node agent/server.mjs >/tmp/my-dashboard-agent.log 2>&1 &

# 2) 等 agent 就绪，避免首屏请求全落 502
for _ in $(seq 1 30); do
  curl -sf -o /dev/null http://127.0.0.1:8787/api/health && break
  sleep 0.3
done

# 3) 80 端口转发由 launchd 常驻（scripts/install-port-forward.sh 装一次）。
#    这里只检测，不抢 sudo：端口能被连上就说明转发器在。
if ! nc -z -w 1 127.0.0.1 80 >/dev/null 2>&1; then
  echo '[serve] 80 端口转发未运行，先执行：bash scripts/install-port-forward.sh'
fi

# 4) 预览服务（127.0.0.1:4173，见 vite.config.ts 的 preview 段）
exec node scripts/server/index.ts