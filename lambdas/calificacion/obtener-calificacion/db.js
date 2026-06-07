const { PrismaClient } = require('./prisma-client');
const http = require('http');

let prismaInstance = null;

const getSecret = () => {
    return new Promise((resolve, reject) => {
        const token = process.env.AWS_SESSION_TOKEN;
        if (!token) {
            console.warn('AWS_SESSION_TOKEN is not defined. Attempting local configuration fallback...');
            return resolve({
                host: process.env.DB_HOST || 'localhost',
                port: process.env.DB_PORT || 5432,
                database: process.env.DB_NAME || 'stay',
                user: process.env.DB_USER || 'postgres',
                password: process.env.DB_PASSWORD || 'postgres'
            });
        }

        const options = {
            hostname: 'localhost',
            port: 2773,
            path: '/secretsmanager/get?secretId=dev/stay/postgresql',
            headers: {
                'X-Aws-Parameters-Secrets-Token': token
            }
        };

        const req = http.get(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                if (res.statusCode === 200) {
                    try {
                        const parsed = JSON.parse(data);
                        const secretString = parsed.SecretString;
                        if (!secretString) {
                            return reject(new Error('SecretString not found in response'));
                        }
                        resolve(JSON.parse(secretString));
                    } catch (err) {
                        reject(err);
                    }
                } else {
                    reject(new Error(`Failed to get secret, status code: ${res.statusCode}, response: ${data}`));
                }
            });
        });

        req.on('error', (err) => {
            reject(err);
        });

        req.end();
    });
};

async function getPrismaClient() {
    if (prismaInstance) return prismaInstance;

    try {
        const dbConfig = await getSecret();
        const host = dbConfig.host || dbConfig.hostname || 'localhost';
        const port = dbConfig.port || 5432;
        const database = dbConfig.database || dbConfig.dbname || dbConfig.databaseName || 'stay';
        const user = dbConfig.user || dbConfig.username || 'postgres';
        const password = dbConfig.password || '';

        const userEscaped = encodeURIComponent(user);
        const passwordEscaped = encodeURIComponent(password);
        
        const sslMode = process.env.DB_SSL === 'false' ? 'disable' : 'require';
        const dbUrl = `postgresql://${userEscaped}:${passwordEscaped}@${host}:${port}/${database}?sslmode=${sslMode}`;

        prismaInstance = new PrismaClient({
            datasources: {
                db: {
                    url: dbUrl
                }
            }
        });

        return prismaInstance;
    } catch (error) {
        console.error('Error initializing Prisma client:', error);
        throw error;
    }
}

module.exports = {
    getPrismaClient
};
