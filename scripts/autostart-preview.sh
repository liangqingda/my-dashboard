#!/usr/bin/env bash
# 供 launchd 调用：以生产构建托管页面（127.0.0.1:4173）。
# 与 scripts/serve.sh 的区别：不重启 agent、不依赖 pnpm（launchd 的 PATH 很干净）。
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

# launchd 不加载用户 shell 配置，nvm 的 node 要自己放进 PATH
export PATH="/Users/lqd/.nvm/versions/node/v26.1.0/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
export AGENT_ALLOWED_ORIGINS="http://localhost:3000,http://127.0.0.1:3000,http://[::1]:3000,http://localhost:4173,http://127.0.0.1:4173,https://dashboard.com,http://dashboard.com"

exec node node_modules/vite/bin/vite.js preview