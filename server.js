import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLibraryImport } from './public/js/library.js';
import { readLibrary, writeLibrary } from './serverLibrary.js';
import { readWledConfig, writeWledConfig } from './serverWled.js';
import { normalizeWledConfig, runWledFeedback } from './wledClient.js';

const root = fileURLToPath(new URL('./public', import.meta.url));
const defaultDatabasePath = fileURLToPath(new URL('./data/library.json', import.meta.url));
const defaultWledDatabasePath = fileURLToPath(new URL('./data/wled.json', import.meta.url));
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(data));
}

function isAllowedWledOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) {
    return true;
  }
  try {
    return ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname);
  } catch {
    return false;
  }
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_000_000) {
      const error = new Error('La requête est trop volumineuse.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('JSON invalide.');
    error.statusCode = 400;
    throw error;
  }
}

async function serveStatic(request, response, pathname) {
  try {
    const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = normalize(join(root, decodeURIComponent(relativePath)));
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      response.writeHead(403).end('Forbidden');
      return;
    }

    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      response.writeHead(404).end('Not found');
      return;
    }

    const body = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(filePath)] ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
}

export function createParolesServer({
  databasePath = defaultDatabasePath,
  wledDatabasePath = defaultWledDatabasePath,
  wledFeedbackOptions = {},
} = {}) {
  let writeQueue = Promise.resolve();
  let wledWriteQueue = Promise.resolve();

  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname === '/api/library') {
        if (request.method === 'GET') {
          sendJson(response, 200, await readLibrary(databasePath));
          return;
        }
        if (request.method === 'PUT') {
          let data;
          try {
            data = parseLibraryImport(await readJsonBody(request));
          } catch (error) {
            error.statusCode ??= 400;
            throw error;
          }
          const operation = writeQueue.then(() => writeLibrary(databasePath, data));
          writeQueue = operation.catch(() => {});
          sendJson(response, 200, await operation);
          return;
        }
        sendJson(response, 405, { error: 'Méthode non autorisée.' });
        return;
      }

      if ((url.pathname === '/api/wled' || url.pathname === '/api/wled/feedback')
        && !isAllowedWledOrigin(request)) {
        sendJson(response, 403, { error: 'Origine non autorisée.' });
        return;
      }

      if (url.pathname === '/api/wled') {
        if (request.method === 'GET') {
          sendJson(response, 200, await readWledConfig(wledDatabasePath));
          return;
        }
        if (request.method === 'PUT') {
          let data;
          try {
            data = normalizeWledConfig(await readJsonBody(request));
          } catch (error) {
            error.statusCode ??= 400;
            throw error;
          }
          const operation = wledWriteQueue.then(() => writeWledConfig(wledDatabasePath, data));
          wledWriteQueue = operation.catch(() => {});
          sendJson(response, 200, await operation);
          return;
        }
        sendJson(response, 405, { error: 'Méthode non autorisée.' });
        return;
      }

      if (url.pathname === '/api/wled/feedback') {
        if (request.method !== 'POST') {
          sendJson(response, 405, { error: 'Méthode non autorisée.' });
          return;
        }
        let data;
        try {
          data = await readJsonBody(request);
        } catch (error) {
          error.statusCode ??= 400;
          throw error;
        }
        if (typeof data?.correct !== 'boolean') {
          const error = new Error('Le résultat de validation est invalide.');
          error.statusCode = 400;
          throw error;
        }
        const config = await readWledConfig(wledDatabasePath);
        const devices = config.devices
          .filter((device) => device.enabled)
          .map((device) => {
            const suffix = device.id === 'wled-1' ? '1' : '2';
            return {
              ...device,
              username: process.env[`WLED_USERNAME_${suffix}`],
              password: process.env[`WLED_PASSWORD_${suffix}`],
            };
          });
        try {
          sendJson(response, 200, await runWledFeedback(devices, {
            ...wledFeedbackOptions,
            correct: data.correct,
          }));
        } catch (error) {
          error.statusCode = 502;
          error.message = 'Impossible de contacter ou de configurer les WLED.';
          throw error;
        }
        return;
      }

      if (url.pathname === '/api/health' && request.method === 'GET') {
        sendJson(response, 200, { ok: true });
        return;
      }

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        sendJson(response, 405, { error: 'Méthode non autorisée.' });
        return;
      }
      await serveStatic(request, response, url.pathname);
    } catch (error) {
      const statusCode = error.statusCode ?? 500;
      sendJson(response, statusCode, {
        error: statusCode === 500 ? 'Impossible d’accéder à la base locale.' : error.message,
      });
    }
  });
}

const isMainModule = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const port = Number(process.env.PORT ?? 3000);
  const databasePath = process.env.DATA_FILE
    ? resolve(process.env.DATA_FILE)
    : defaultDatabasePath;
  const wledDatabasePath = process.env.WLED_DATA_FILE
    ? resolve(process.env.WLED_DATA_FILE)
    : defaultWledDatabasePath;
  const server = createParolesServer({ databasePath, wledDatabasePath });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Paroles disponible sur http://127.0.0.1:${port}`);
  });
}
