#!/bin/bash

# CRM 系统 ECS 部署脚本
# 使用方法: ./deploy-ecs.sh

set -e

echo "🚀 开始部署 CRM 后端服务到 ECS..."

# 配置变量
APP_NAME="crm-api"
APP_DIR="/opt/crm-api"
PORT=3001
NODE_ENV="production"

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 未安装 Node.js，请先安装"
    exit 1
fi

echo "✅ Node.js 版本: $(node -v)"

# 创建应用目录
sudo mkdir -p $APP_DIR
sudo chown $USER:$USER $APP_DIR

# 复制文件到应用目录
echo "📦 复制应用文件..."
cp -r api package.json tsconfig.json $APP_DIR/
cd $APP_DIR

# 安装依赖
echo "📥 安装依赖..."
npm install --production

# 编译 TypeScript
echo "🔨 编译 TypeScript..."
npm run build:api

# 创建数据目录
mkdir -p data

# 创建 systemd 服务
echo "⚙️  配置 systemd 服务..."
sudo tee /etc/systemd/system/$APP_NAME.service > /dev/null <<EOF
[Unit]
Description=CRM API Service
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$APP_DIR
ExecStart=/usr/bin/node dist/api/index.js
Restart=on-failure
RestartSec=10
Environment=NODE_ENV=$NODE_ENV
Environment=PORT=$PORT

[Install]
WantedBy=multi-user.target
EOF

# 重新加载 systemd
sudo systemctl daemon-reload

# 启用并启动服务
echo "🔄 启动服务..."
sudo systemctl enable $APP_NAME
sudo systemctl restart $APP_NAME

# 等待服务启动
sleep 3

# 检查服务状态
if sudo systemctl is-active --quiet $APP_NAME; then
    echo "✅ 服务启动成功！"
    echo "📊 服务状态:"
    sudo systemctl status $APP_NAME --no-pager
else
    echo "❌ 服务启动失败"
    sudo journalctl -u $APP_NAME -n 50 --no-pager
    exit 1
fi

echo ""
echo "🎉 部署完成！"
echo "📍 后端 API 地址: http://$(hostname -I | awk '{print $1}'):$PORT"
echo "📁 数据目录: $APP_DIR/data"
echo ""
echo "常用命令:"
echo "  查看状态: sudo systemctl status $APP_NAME"
echo "  查看日志: sudo journalctl -u $APP_NAME -f"
echo "  重启服务: sudo systemctl restart $APP_NAME"
echo "  停止服务: sudo systemctl stop $APP_NAME"
