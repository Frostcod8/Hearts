# Hearts Online (红心大战在线/局域网版)

基于 Node.js、Express、Socket.IO 与 SQLite 的 4 人红心大战（Hearts）在线对战游戏，支持智能 AI 补位、超时自动托管、房间自定义规则、中英双语、移动端自适应与 Docker 一键公网部署。

## 核心特性

- **智能 AI 补位 & 双难度**：大厅一键 **「🤖 单人打 AI」**，等待房间内房主可增删 AI、一键补满或踢人。支持 **高手模式**（记牌、缺门追踪、诱出/甩出 `♠Q`、`♦J` 争夺与射月攻防）和 **休闲模式**。
- **超时自动托管（防挂机）**：传牌与出牌阶段显示实时倒计时，超时自动由智能 AI 托管代打，玩家随时一键取消托管恢复手动控制。
- **自定义房间规则与私密房**：建房可选 **50 分快速局 / 100 分标准局**、经典 **方块 J（`♦J` -10 分）** 变体、房间密码、私密房（仅邀请链接可进）与一键复制邀请链接（`?room=xxx`）。
- **高级牌桌动效 & 合法牌高亮**：前后端共享规则引擎（`/js/rules.js`），可出牌多层呼吸金光 + 错峰流光扫面、不可出牌不透明暗化分层；传牌后新收到的 3 张牌带 `NEW` 蓝光标识；收墩 4 张牌飞向赢家并飘出 `+13 ♠Q` / `-10 ♦J` 分数提示；手机端两步防误触。
- **完整公网体验**：中英双语一键切换、游客快速开始、大厅排行榜、上一墩回看、回合得分明细、观战视角切换、快捷表情气泡、Web Audio 轻音效（可静音）。
- **公网安全与运维加固**：SQLite WAL 并发模式、最大房间数与单 IP 并发连接数限制、登录/注册限流、安全响应头、`trust proxy`、可配置 `CORS_ORIGIN` 以及 Docker 一键上线。

## 快速开始

### 本地运行（Node.js >= 18）

```bash
cd hearts-lan
npm install
npm start
```

默认监听 `http://localhost:3000`。

### Docker 一键公网部署

```bash
export JWT_SECRET="$(openssl rand -hex 32)"
docker compose up -d --build
```

默认将数据持久化到 Docker 卷 `hearts-data`（容器内路径 `/data/hearts.db`），健康检查接口为 `GET /api/health`。

### 环境变量

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | HTTP / WebSocket 监听端口 |
| `JWT_SECRET` | 开发默认值 | JWT 签名密钥（**公网生产环境务必设置强随机字符串**） |
| `JWT_EXPIRES_IN` | `7d` | 登录令牌有效期 |
| `DB_PATH` | `./hearts.db` | SQLite 数据库路径（Docker 下为 `/data/hearts.db`） |
| `TRUST_PROXY` | `1` | 反向代理层数（Nginx / Caddy / Cloudflare 等） |
| `CORS_ORIGIN` | 空（同源） | Socket.IO 跨域白名单（逗号分隔或 `*`） |
| `MAX_ROOMS` | `100` | 服务器最大同时活跃房间数 |
| `MAX_CONNECTIONS_PER_IP` | `20` | 单 IP 最大并发 WebSocket 连接数 |

### Nginx 反向代理参考（开启 WebSocket）

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

## 运行测试

```bash
cd hearts-lan
npm test                 # 运行全部单元测试 + 自动化集成测试
npm run test:unit        # 仅运行规则与 AI 单元测试
npm run test:integration # 仅运行端到端集成测试
```
