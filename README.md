# Hearts LAN (红心大战局域网版)

基于 Node.js、Express、Socket.IO 与 SQLite 的 4 人局域网红心大战（Hearts）在线对战游戏。

## 项目结构

```text
Hearts/
├── .gitignore
├── README.md
└── hearts-lan/
    ├── .env.example          # 环境变量示例
    ├── package.json
    ├── server.js             # 服务启动入口
    ├── src/
    │   ├── app.js            # Express + Socket.IO 应用工厂
    │   ├── config.js         # 集中配置与环境变量读取
    │   ├── database.js       # SQLite 异步封装与表结构初始化
    │   ├── game/
    │   │   ├── GameRoom.js   # 房间模型、座位与定时器管理
    │   │   └── rules.js      # 红心大战核心规则与计分纯函数
    │   ├── routes/
    │   │   └── auth.js       # 注册、登录、个人资料、头像、战绩接口
    │   ├── socket/
    │   │   └── handlers.js   # Socket.IO 大厅、房间与对局事件处理
    │   └── utils/
    │       └── validation.js # 输入校验、头像安全校验与脱敏工具
    ├── public/
    │   ├── index.html        # 前端页面
    │   ├── style.css         # 样式表
    │   └── script.js         # 客户端交互与 Socket.IO 状态同步
    ├── test/
    │   └── rules.test.js     # 规则与校验单元测试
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

默认监听 `http://localhost:3000`。局域网内其他设备可通过 `http://<本机IP>:3000` 访问。

### 环境变量（可选）

可参考 `hearts-lan/.env.example` 配置：

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | HTTP / WebSocket 监听端口 |
| `JWT_SECRET` | 开发默认值 | JWT 签名密钥（生产环境务必配置） |
| `JWT_EXPIRES_IN` | `7d` | 登录令牌有效期 |
| `DB_PATH` | `./hearts.db` | SQLite 数据库文件路径 |

## 运行测试

```bash
cd hearts-lan
npm test              # 运行单元测试 + 自动化集成测试
npm run test:unit     # 仅运行规则与校验单元测试
npm run test:integration # 仅运行端到端集成测试
```

更多测试说明请参考 [hearts-lan/README-TEST.md](hearts-lan/README-TEST.md)。
