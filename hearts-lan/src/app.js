const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const { createConfig } = require('./config');
const { createDatabase } = require('./database');
const { createAuthRouter } = require('./routes/auth');
const { registerSocketHandlers } = require('./socket/handlers');

function createApp(configOverrides = {}) {
    const config = createConfig(configOverrides);
    const db = createDatabase(config.dbPath);
    const rooms = {};

    const app = express();
    app.set('trust proxy', config.trustProxy);

    const server = http.createServer(app);
    const ioOptions = config.corsOrigin
        ? { cors: { origin: config.corsOrigin, methods: ['GET', 'POST'] } }
        : {};
    const io = new Server(server, ioOptions);

    // Basic security headers for public internet deployment
    app.use((req, res, next) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'SAMEORIGIN');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        next();
    });

    // Expose shared Hearts rules engine to browser client (single source of truth)
    const rulesFilePath = path.join(__dirname, 'game', 'rules.js');
    app.get('/js/rules.js', (req, res) => {
        res.type('application/javascript');
        res.sendFile(rulesFilePath);
    });

    const { notifyAvatarUpdated } = registerSocketHandlers({ io, db, rooms, config });

    app.use(express.static(path.join(__dirname, '..', 'public')));
    app.use(express.json({ limit: config.jsonBodyLimit }));

    app.get('/api/health', (req, res) => {
        res.json({ status: 'ok' });
    });

    app.use('/api', createAuthRouter({ db, config, onAvatarUpdated: notifyAvatarUpdated }));

    app.use((err, req, res, next) => {
        if (!err) return next();
        if (err.type === 'entity.too.large') {
            return res.status(413).json({ error: 'Payload too large' });
        }
        if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
            return res.status(400).json({ error: 'Invalid JSON body' });
        }
        console.error('[ERROR] Express middleware:', err.message);
        return res.status(500).json({ error: 'Internal server error' });
    });

    async function listen(port = config.port, host = '0.0.0.0') {
        await db.ready;
        return new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(port, host, () => {
                server.removeListener('error', reject);
                resolve(server.address());
            });
        });
    }

    async function close() {
        for (const room of Object.values(rooms)) {
            room.clearTimers();
        }
        await new Promise((resolve) => io.close(() => resolve()));
        if (server.listening) {
            await new Promise((resolve) => server.close(() => resolve()));
        }
        await db.close();
    }

    return { app, server, io, db, rooms, config, listen, close };
}

module.exports = { createApp };
