# Hearts Online (红心大战在线/局域网版)

基于 Node.js、Express、Socket.IO 与 SQLite 的 4 人红心大战（Hearts）多人在线对战游戏，支持智能 AI 补位、移动端自适应与公网部署。

## 核心特性

- **智能 AI 补位（单人/多人随时开局）**：大厅支持一键 **"Solo vs AI"**，房主也可在等待房间逐个增删 AI 或一键补满。AI 具备记牌、追踪缺门、诱出/甩出黑桃 Q（`♠Q`）、高张垫牌、射月攻防与最优传牌策略。
- **合法牌实时高亮 & 防误触**：前后端共用同一套规则引擎（`/js/rules.js`），轮到出牌时合法牌自动高亮抬起、非法牌变暗并在点击时给出规则提示；触屏/手机端采用“轻点预选 + 再次点击确认”防误触机制。
- **手机端与公网适配**：自适应桌面/平板/手机竖屏与横屏，支持动态手牌间距计算、安全区适配（`100dvh` / `safe-area-inset`）、邀请链接（`?room=xxx`）、游客快速体验、排行榜、上一墩回看、每回合记分明细、快捷表情气泡及可静音 Web Audio 音效。
- **公网安全加固**：内置 `trust proxy`、安全响应头、可选 `CORS_ORIGIN`、登录/注册轻量限流、JWT 鉴权与防 XSS 渲染。

## 项目结构

```text
Hearts/
├── .gitignore
├── README.md
└── hearts-lan/
    ├── .env.example          # 环境变量示例
    ├── package.json
    ├── server.js             # 服务启动入口（支持 SIGINT/SIGTERM 优雅退出）
    ├── src/
    │   ├── app.js            # Express + Socket.IO 应用工厂
    │   ├── config.js         # 集中配置与环境变量读取
    │   ├── database.js       # SQLite 异步封装与表结构初始化
    │   ├── game/
    │   │   ├── ai.js         # 进阶红心大战 AI（记牌/缺门追踪/射月攻防）
    │   │   ├── GameRoom.js   # 房间模型、AI 座位、历史记录与定时器管理
    │   │   └── rules.js      # 前后端共享的核心规则与计分纯函数
    │   ├── routes/
    │   │   └── auth.js       # 注册、登录、游客登录、排行榜、个人资料、头像、战绩接口
    │   ├── socket/
    │   │   └── handlers.js   # Socket.IO 大厅、房间、AI 驱动与表情事件处理
    │   └── utils/
    │       └── validation.js # 输入校验、头像安全校验与脱敏工具
    ├── public/
    │   ├── index.html        # 响应式前端页面
    │   ├── style.css         # 桌面/平板/手机竖横屏样式
    │   ├── sound.js          # Web Audio 合成轻音效模块
    │   └── script.js         # 客户端交互、合法牌高亮与状态同步
    ├── test/
    │   ├── rules.test.js     # 规则、校验与房间模型单元测试
    │   └── ai.test.js        # AI 策略与 40 局随机对战基准测试
    ├── test-game.js          # 端到端集成测试（自动拉起内存数据库实例）
    ├── README-TEST.md        # 测试说明文档
    └── test-manual.md        # 手动测试检查清单
```

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 8

### 安装与启动

```bash
cd hearts-lan
npm install
npm start
```

默认监听 `http://localhost:3000`。

## 公网部署说明

### 环境变量

参考 [`hearts-lan/.env.example`](hearts-lan/.env.example)：

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | HTTP / WebSocket 监听端口 |
| `JWT_SECRET` | 开发默认值 | JWT 签名密钥（**公网生产环境务必设置强随机字符串**） |
| `JWT_EXPIRES_IN` | `7d` | 登录令牌有效期 |
| `DB_PATH` | `./hearts.db` | SQLite 数据库路径（容器部署请挂载持久化卷） |
| `TRUST_PROXY` | `1` | 反向代理层数（Nginx / Caddy / Cloudflare 等） |
| `CORS_ORIGIN` | 空（同源） | 跨域白名单（逗号分隔或 `*`） |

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

健康检查接口：`GET /api/health` 返回 `{"status":"ok"}`。

## 运行测试

```bash
cd hearts-lan
npm test                 # 运行全部单元测试 + 自动化集成测试
npm run test:unit        # 仅运行规则与 AI 单元测试
npm run test:integration # 仅运行端到端集成测试
```
