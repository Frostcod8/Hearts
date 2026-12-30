const crypto = require('crypto');
const fs = require('fs');
const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const { createConfig } = require('./config');
const { createDatabase } = require('./database');
const { createAuthRouter } = require('./routes/auth');
const { registerSocketHandlers } = require('./socket/handlers');

function computeAssetVersion(publicDir, extraFiles = []) {
    const hash = crypto.createHash('md5');
    try {
        const files = fs.readdirSync(publicDir).sort();
        for (const name of files) {
            const full = path.join(publicDir, name);
            const stat = fs.statSync(full);
            if (stat.isFile()) {
                hash.update(name);
                hash.update(fs.readFileSync(full));
            }
        }
        for (const extra of extraFiles) {
            if (fs.existsSync(extra)) {
                hash.update(fs.readFileSync(extra));
            }
        }
    } catch (err) {
        hash.update(String(Date.now()));
    }
    return hash.digest('hex').slice(0, 10);
}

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

    const publicDir = path.join(__dirname, '..', 'public');
    const rulesFilePath = path.join(__dirname, 'game', 'rules.js');
    const assetVersion = computeAssetVersion(publicDir, [rulesFilePath]);
    const indexHtmlRaw = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
    const versionedIndexHtml = indexHtmlRaw.replace(
        /(href|src)="((?:\/js\/)?[a-zA-Z0-9._-]+\.(?:css|js))"/g,
        (match, attr, assetUrl) => `${attr}="${assetUrl}?v=${assetVersion}"`
    );

    // Serve cache-busted index.html with no-cache so WeChat/mobile browsers always fetch latest release
    app.get(['/', '/index.html'], (req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.type('text/html; charset=utf-8');
        res.send(versionedIndexHtml);
    });

    // Expose shared Hearts rules engine to browser client (single source of truth)
    app.get('/js/rules.js', (req, res) => {
        res.type('application/javascript');
        if (req.query.v) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
        }
        res.sendFile(rulesFilePath);
    });

    const { notifyAvatarUpdated, notifyCosmeticsUpdated } = registerSocketHandlers({ io, db, rooms, config });

    app.get('/sw.js', (req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.type('application/javascript; charset=utf-8');
        res.sendFile(path.join(publicDir, 'sw.js'));
    });

    app.get('/manifest.json', (req, res) => {
        res.setHeader('Cache-Control', 'no-cache');
        res.type('application/manifest+json; charset=utf-8');
        res.sendFile(path.join(publicDir, 'manifest.json'));
    });

    app.use(express.static(publicDir, {
        index: false,
        setHeaders(res, filePath) {
            if (/\.(css|js)$/i.test(filePath)) {
                res.setHeader('Cache-Control', 'public, max-age=86400');
            }
        }
    }));
    app.use(express.json({ limit: config.jsonBodyLimit }));

    app.get('/api/health', (req, res) => {
        res.json({ status: 'ok', version: assetVersion });
    });

    app.use('/api', createAuthRouter({
        db,
        config,
        onAvatarUpdated: notifyAvatarUpdated,
        onCosmeticsUpdated: notifyCosmeticsUpdated
    }));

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
