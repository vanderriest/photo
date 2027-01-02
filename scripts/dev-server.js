#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_GALLERIES = new Set(['home', 'personal', 'analoog', 'contact']);
const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.yml': 'text/yaml; charset=utf-8',
  '.yaml': 'text/yaml; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

// Optional Sass watcher when launched with --watch-sass
let sassProcess = null;
if (process.argv.includes('--watch-sass')) {
  const sassBin = path.join(ROOT, 'node_modules', '.bin', 'sass');
  sassProcess = spawn(
    sassBin,
    ['--watch', 'src/scss/main.scss:assets/css/main.css', '--source-map'],
    { cwd: ROOT, stdio: 'inherit' }
  );
  sassProcess.on('error', (err) => {
    console.error('[sass] Failed to start watcher:', err.message);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function sanitizeFilename(rawName, mimeExt) {
  const base = path.basename(String(rawName || 'photo')).replace(/[^a-zA-Z0-9._-]/g, '-');
  let ext = path.extname(base).toLowerCase();
  let stem = base.slice(0, ext ? -ext.length : undefined).replace(/-+/g, '-').replace(/^-|-$/g, '') || 'photo';
  if (!ALLOWED_IMAGE_EXTS.has(ext)) {
    ext = mimeExt || '.jpg';
  }
  return `upload-${Date.now()}-${stem}${ext}`;
}

function handleApi(req, res, parsedUrl) {
  const gallery = parsedUrl.searchParams.get('gallery');
  if (!ALLOWED_GALLERIES.has(gallery)) {
    sendJson(res, 400, { error: 'Invalid gallery category' });
    return;
  }

  const galleryDir = path.join(ROOT, 'assets', 'images', gallery);
  fs.mkdirSync(galleryDir, { recursive: true });

  // GET /api/photos?gallery=home|personal|35mmfilm
  if (req.method === 'GET' && parsedUrl.pathname === '/api/photos') {
    fs.readdir(galleryDir, (err, files) => {
      if (err) {
        sendJson(res, 500, { error: 'Could not list gallery folder' });
        return;
      }
      const photos = files
        .filter((f) => ALLOWED_IMAGE_EXTS.has(path.extname(f).toLowerCase()))
        .sort()
        .map((filename) => ({
          filename,
          src: `assets/images/${gallery}/${filename}`,
          uploaded: filename.startsWith('upload-')
        }));
      sendJson(res, 200, { gallery, photos });
    });
    return;
  }

  // POST /api/upload?gallery=home|personal|35mmfilm
  if (req.method === 'POST' && parsedUrl.pathname === '/api/upload') {
    let body = '';
    let size = 0;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_UPLOAD_BYTES) {
        sendJson(res, 413, { error: 'File too large (max 25MB)' });
        req.destroy();
        return;
      }
      body += chunk.toString('utf8');
    });

    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const match = /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/.exec(payload.dataUrl || '');
        if (!match) {
          sendJson(res, 400, { error: 'Invalid image data' });
          return;
        }
        const mimeType = match[1].toLowerCase();
        const mimeExt = mimeType === 'jpeg' ? '.jpg' : `.${mimeType.replace(/[^a-z0-9]/g, '')}`;
        const buffer = Buffer.from(match[2], 'base64');
        const filename = sanitizeFilename(payload.filename, mimeExt);
        const target = path.join(galleryDir, filename);

        fs.writeFile(target, buffer, (err) => {
          if (err) {
            sendJson(res, 500, { error: 'Failed to save photo' });
            return;
          }
          sendJson(res, 201, {
            filename,
            src: `assets/images/${gallery}/${filename}`
          });
        });
      } catch (_err) {
        sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
    });
    return;
  }

  // DELETE /api/photos?gallery=home|personal|35mmfilm&file=<filename>
  if (req.method === 'DELETE' && parsedUrl.pathname === '/api/photos') {
    const file = path.basename(parsedUrl.searchParams.get('file') || '');
    if (!file || !file.startsWith('upload-')) {
      sendJson(res, 400, { error: 'Only uploaded photos can be deleted' });
      return;
    }
    const target = path.join(galleryDir, file);
    if (!target.startsWith(galleryDir + path.sep)) {
      sendJson(res, 403, { error: 'Forbidden path' });
      return;
    }
    fs.unlink(target, (err) => {
      if (err && err.code !== 'ENOENT') {
        sendJson(res, 500, { error: 'Failed to delete photo' });
        return;
      }
      sendJson(res, 200, { deleted: file });
    });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}

function resolveFilePath(urlPath) {
  const cleanUrl = decodeURIComponent(urlPath.split('?')[0]);
  const candidate = cleanUrl === '/' ? '/index.html' : cleanUrl;

  const fullPath = path.resolve(ROOT, '.' + candidate);
  if (!fullPath.startsWith(ROOT)) {
    return null;
  }

  if (fs.existsSync(fullPath)) {
    const stat = fs.statSync(fullPath);
    if (stat.isFile()) return fullPath;
    if (stat.isDirectory()) {
      const dirIndex = path.join(fullPath, 'index.html');
      if (fs.existsSync(dirIndex) && fs.statSync(dirIndex).isFile()) {
        return dirIndex;
      }
    }
  }

  const withHtml = fullPath + '.html';
  if (fs.existsSync(withHtml) && fs.statSync(withHtml).isFile()) {
    return withHtml;
  }

  return null;
}

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);

  if (parsedUrl.pathname === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (parsedUrl.pathname === '/api/photos' || parsedUrl.pathname === '/api/upload') {
    handleApi(req, res, parsedUrl);
    return;
  }

  const filePath = resolveFilePath(req.url || '/');

  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>404</title></head><body style="font-family:Roboto,sans-serif;padding:48px;text-align:center;"><h1>404 — Page not found</h1><p><a href="/">Back to Home</a></p></body></html>');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal server error');
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
});

// Listen on all interfaces (IPv4 + IPv6) so previews/proxies can reach the server.
// Override with HOST=127.0.0.1 to restrict to local loopback only.
const HOST = process.env.HOST || '::';

server.listen(PORT, HOST, () => {
  console.log(`Portfolio dev server running at http://localhost:${PORT}`);
});

function shutdown() {
  if (sassProcess) {
    sassProcess.kill('SIGTERM');
  }
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
