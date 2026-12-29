const { createApp } = require('./src/app');

const instance = createApp();

if (instance.config.isDefaultJwtSecret && process.env.NODE_ENV === 'production') {
    console.warn('[WARN] Using default JWT_SECRET in production. Set JWT_SECRET in environment variables.');
}

instance.listen().then((addr) => {
    console.log(`Server running on port ${addr.port}`);
}).catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
});

async function shutdown(signal) {
    console.log(`Received ${signal}, shutting down gracefully...`);
    try {
        await instance.close();
        process.exit(0);
    } catch (err) {
        console.error('Error during shutdown:', err);
        process.exit(1);
    }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
