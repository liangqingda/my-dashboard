#!/usr/bin/env bash
# ClashX Pro 的订阅更新会覆盖 iKuuu_V2.yaml，把 dashboard.com 的本机映射重新加上并重载。
# 只有在「打开 dashboard.com 却发现连的是公网」时才需要跑一次。
set -euo pipefail

CONFIG="$HOME/.config/clash/iKuuu_V2.yaml"
if [ ! -f "$CONFIG" ]; then
  echo "找不到 $CONFIG，检查 ClashX Pro 当前选中的配置名"
  exit 1
fi

python3 - "$CONFIG" <<'PY'
import pathlib
import sys

path = pathlib.Path(sys.argv[1])
text = path.read_text()
if "dashboard.com: 127.0.0.1" not in text:
    text = text.replace("hosts:\n", "hosts:\n  dashboard.com: 127.0.0.1\n", 1)
if "DOMAIN,dashboard.com,DIRECT" not in text:
    text = text.replace("rules:\n", "rules:\n - DOMAIN,dashboard.com,DIRECT\n", 1)
path.write_text(text)
PY

# ClashX Pro 的控制接口端口是随机分配的，从它的监听列表里探一个能应答 /version 的
API_PORT="$(lsof -nP -iTCP -sTCP:LISTEN 2>/dev/null \
  | grep ClashX \
  | awk '{print $9}' \
  | grep '^127\.0\.0\.1:' \
  | cut -d: -f2 \
  | while read -r port; do
      if curl -sf --max-time 1 "http://127.0.0.1:${port}/version" >/dev/null 2>&1; then
        echo "$port"
        break
      fi
    done | head -1)"

if [ -z "$API_PORT" ]; then
  echo "没找到 Clash 控制接口，请在菜单栏点「重载配置」"
  exit 1
fi

curl -s -X PUT "http://127.0.0.1:${API_PORT}/configs?force=true" \
  -H 'Content-Type: application/json' \
  -d "{\"path\":\"${CONFIG}\"}" \
  -o /dev/null \
  -w "已重载配置（HTTP %{http_code}）\n"