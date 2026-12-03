#!/usr/bin/env bash
# 安装 dashboard.com 的本地入口（系统级守护进程，开机自启、崩溃自恢复）：
# - 443：TCP 转发到 vite preview 的 127.0.0.1:4173（preview 侧终止 TLS）
# - 80：301 到 https，浏览器敲裸域名也能落进安全上下文
# 只需执行一次，之后由 launchd 托管；重复执行等于覆盖重装。
set -euo pipefail

cd "$(dirname "$0")/.." || exit 1

# 自签证书：只服务 dashboard.com，证书与私钥都不入库（.gitignore 已排除）。
# 缺失时才生成；换机器重跑本脚本会补上。
if [ ! -f .certs/dashboard.com.pem ] || [ ! -f .certs/dashboard.com-key.pem ]; then
  mkdir -p .certs
  openssl req -x509 -newkey rsa:2048 -nodes \
    -keyout .certs/dashboard.com-key.pem \
    -out .certs/dashboard.com.pem \
    -days 825 \
    -subj "/CN=dashboard.com" \
    -addext "subjectAltName=DNS:dashboard.com,DNS:localhost,IP:127.0.0.1" >/dev/null 2>&1
  echo "已生成自签证书：.certs/dashboard.com.pem"
fi

# launchd 的 PATH 很干净，plist 里必须写 node 的绝对路径。
# 优先取 nvm 里最新的版本，取不到才退回当前 shell 的 node。
NODE_BIN="$(ls -d /Users/lqd/.nvm/versions/node/*/bin/node 2>/dev/null | sort -V | tail -1)"
if [ ! -x "$NODE_BIN" ]; then
  NODE_BIN="$(command -v node)"
fi

PLIST=/Library/LaunchDaemons/com.mydashboard.portforward.plist

sudo tee "$PLIST" >/dev/null <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.mydashboard.portforward</string>
  <key>ProgramArguments</key>
  <array>
    <string>${NODE_BIN}</string>
    <string>${PWD}/scripts/port-forward.mjs</string>
    <string>4173</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>/tmp/my-dashboard-forward.log</string>
  <key>StandardErrorPath</key>
  <string>/tmp/my-dashboard-forward.log</string>
</dict>
</plist>
EOF

sudo chown root:wheel "$PLIST"
sudo chmod 644 "$PLIST"
sudo launchctl bootout system/com.mydashboard.portforward 2>/dev/null || true
sudo launchctl bootstrap system "$PLIST"

echo "已安装：${PLIST}"
echo "node: ${NODE_BIN}"
echo "停止：sudo launchctl bootout system/com.mydashboard.portforward"