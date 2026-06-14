# CRM 系统部署文档

## 架构说明

- **前端**: Vue 3 + Vant → 部署到 Vercel
- **后端**: Node.js + Express → 部署到 ECS
- **数据存储**: Excel 文件（无需数据库）

---

## 一、后端部署（ECS）

### 1. 准备服务器

要求：
- Linux 系统（推荐 Ubuntu 20.04+）
- Node.js 18+
- 开放端口 3001

### 2. 安装 Node.js

```bash
# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 验证安装
node -v
npm -v
```

### 3. 上传代码到服务器

```bash
# 方式1: 使用 scp
scp -r api/ package.json tsconfig.json deploy-ecs.sh user@your-server:/tmp/crm/

# 方式2: 使用 git
ssh user@your-server
cd /opt
git clone your-repo-url crm-api
cd crm-api
```

### 4. 执行部署脚本

```bash
cd /tmp/crm  # 或你的代码目录
chmod +x deploy-ecs.sh
./deploy-ecs.sh
```

### 5. 验证服务

```bash
# 查看服务状态
sudo systemctl status crm-api

# 查看日志
sudo journalctl -u crm-api -f

# 测试 API
curl http://localhost:3001/api/health
```

### 6. 配置防火墙

```bash
# 开放 3001 端口
sudo ufw allow 3001/tcp

# 或在云控制台配置安全组规则
```

---

## 二、前端部署（Vercel）

### 1. 配置环境变量

在 Vercel 项目设置中添加：
- `VITE_API_BASE_URL`: `http://your-ecs-ip:3001/api`

### 2. 部署到 Vercel

#### 方式1: 通过 GitHub 自动部署（推荐）

1. 将代码推送到 GitHub
2. 在 Vercel 导入项目
3. 自动部署

#### 方式2: 使用 Vercel CLI

```bash
# 安装 Vercel CLI
npm i -g vercel

# 登录
vercel login

# 部署
vercel --prod
```

### 3. 配置自定义域名（可选）

在 Vercel 项目设置中：
1. 添加域名
2. 按提示配置 DNS 记录

---

## 三、配置说明

### 环境变量

创建 `.env` 文件：

```bash
# 后端
PORT=3001
JWT_SECRET=your-secret-key-change-in-production
NODE_ENV=production

# 前端
VITE_API_BASE_URL=http://your-ecs-ip:3001/api
```

### 数据存储

数据存储在 `api/data/` 目录下的 Excel 文件中：
- `users.xlsx` - 用户数据
- `tasks.xlsx` - 任务数据
- `customers.xlsx` - 客户数据
- `call_records.xlsx` - 通话记录
- `task_numbers.xlsx` - 任务号码
- `follow_ups.xlsx` - 跟进记录

**重要**: 定期备份 `api/data/` 目录！

---

## 四、常用命令

### 后端服务

```bash
# 查看状态
sudo systemctl status crm-api

# 重启服务
sudo systemctl restart crm-api

# 停止服务
sudo systemctl stop crm-api

# 查看日志
sudo journalctl -u crm-api -f

# 查看最近 100 行日志
sudo journalctl -u crm-api -n 100
```

### 数据备份

```bash
# 备份数据
tar -czf crm-backup-$(date +%Y%m%d).tar.gz api/data/

# 恢复数据
tar -xzf crm-backup-YYYYMMDD.tar.gz
```

---

## 五、故障排查

### 后端无法启动

```bash
# 查看错误日志
sudo journalctl -u crm-api -n 50 --no-pager

# 检查端口占用
sudo lsof -i :3001

# 检查权限
ls -la api/data/
```

### 前端无法访问后端

1. 检查 ECS 防火墙是否开放 3001 端口
2. 检查 Vercel 环境变量 `VITE_API_BASE_URL` 是否正确
3. 测试后端 API: `curl http://your-ecs-ip:3001/api/health`

### 数据丢失

1. 检查 `api/data/` 目录权限
2. 查看是否有备份文件
3. 检查磁盘空间: `df -h`

---

## 六、安全建议

1. **修改 JWT_SECRET**: 使用复杂的随机字符串
2. **配置 HTTPS**: 使用 Nginx 反向代理 + Let's Encrypt
3. **定期备份**: 每天自动备份 `api/data/` 目录
4. **限制访问**: 配置 IP 白名单或使用 VPN
5. **更新系统**: 定期更新 Node.js 和系统包

---

## 七、性能优化

### Nginx 反向代理（推荐）

```nginx
server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 启用 Gzip

```bash
sudo apt-get install nginx
sudo systemctl enable nginx
```

---

## 八、联系方式

如有问题，请检查日志或联系技术支持。
