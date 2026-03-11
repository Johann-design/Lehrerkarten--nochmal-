/**
 * PI TRAINER – server.js
 * Pure Node.js HTTP server (no external dependencies).
 * - Serves all static files from this directory
 * - REST API: GET /api/leaderboard  → returns scores (JSON)
 *             POST /api/leaderboard → adds a score entry
 *             DELETE /api/leaderboard/:id → removes an entry (admin)
 *
 * Usage:  node server.js
 * Access: http://localhost:8080 (from any device in the same network)
 */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

// ── Config ─────────────────────────────────────────────────
const PORT = 8080;
const STATIC_DIR = __dirname;
const DB_FILE = path.join(__dirname, 'leaderboard.json');
const MAX_ENTRIES = 200;   // Keep only the top 200 entries

// ── MIME types ──────────────────────────────────────────────
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml',
};

// ── Database helpers ────────────────────────────────────────
function readDB() {
    try {
        if (!fs.existsSync(DB_FILE)) return [];
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        return JSON.parse(raw) || [];
    } catch { return []; }
}

function writeDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ── JSON response helper ────────────────────────────────────
function sendJSON(res, status, data) {
    const body = JSON.stringify(data);
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Content-Length': Buffer.byteLength(body),
    });
    res.end(body);
}

// ── Static file handler ─────────────────────────────────────
function serveStatic(res, urlPath) {
    const safePath = path.normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = path.join(STATIC_DIR, safePath === '/' ? 'index.html' : safePath);

    // Only allow files inside STATIC_DIR
    if (!filePath.startsWith(STATIC_DIR)) {
        res.writeHead(403); res.end('Forbidden'); return;
    }

    fs.readFile(filePath, (err, data) => {
        if (err) {
            if (err.code === 'ENOENT') { res.writeHead(404); res.end('Not Found'); }
            else { res.writeHead(500); res.end('Server Error'); }
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': MIME[ext] || 'application/octet-stream',
            'Cache-Control': 'no-cache',
        });
        res.end(data);
    });
}

// ── Request body reader ─────────────────────────────────────
function readBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => { body += chunk; if (body.length > 20000) reject(new Error('Too large')); });
        req.on('end', () => { try { resolve(JSON.parse(body)); } catch { resolve(null); } });
        req.on('error', reject);
    });
}

// ── HTTP Server ─────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const method = req.method.toUpperCase();

    // CORS preflight
    if (method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
        });
        res.end(); return;
    }

    // ── API Routes ──────────────────────────────────────────
    if (url.pathname === '/api/leaderboard') {

        if (method === 'GET') {
            const entries = readDB();
            sendJSON(res, 200, entries);
            return;
        }

        if (method === 'POST') {
            const body = await readBody(req).catch(() => null);
            if (!body || typeof body.name !== 'string' || !body.name.trim()) {
                sendJSON(res, 400, { error: 'name is required' }); return;
            }

            const entry = {
                id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                name: body.name.trim().slice(0, 20),
                mode: ['easy', 'medium', 'hard'].includes(body.mode) ? body.mode : 'easy',
                length: Number(body.length) || 10,
                digits: Number(body.digits) || 0,
                errors: Number(body.errors) || 0,
                time: Number(body.time) || 0,
                won: Boolean(body.won),
                date: new Date().toISOString(),
            };

            let entries = readDB();
            entries.unshift(entry);

            // Sort: won first, then by digits desc, then errors asc
            entries.sort((a, b) => {
                if (a.won !== b.won) return b.won - a.won;
                if (b.digits !== a.digits) return b.digits - a.digits;
                if (a.errors !== b.errors) return a.errors - b.errors;
                return a.time - b.time;
            });

            if (entries.length > MAX_ENTRIES) entries = entries.slice(0, MAX_ENTRIES);
            writeDB(entries);
            sendJSON(res, 201, entry);
            return;
        }
    }

    // ── Static Files ────────────────────────────────────────
    serveStatic(res, url.pathname);
});

server.listen(PORT, '0.0.0.0', () => {
    const ifaces = require('os').networkInterfaces();
    const ips = [];
    Object.values(ifaces).forEach(list =>
        list.forEach(i => { if (i.family === 'IPv4' && !i.internal) ips.push(i.address); })
    );
    console.log('\n  ██████╗ ██╗    ████████╗██████╗  █████╗ ██╗███╗   ██╗███████╗██████╗');
    console.log('  ██╔══██╗██║       ██╔══╝ ██╔══██╗██╔══██╗██║████╗  ██║██╔════╝██╔══██╗');
    console.log('  ██████╔╝██║       ██║    ██████╔╝███████║██║██╔██╗ ██║█████╗  ██████╔╝');
    console.log('  ██╔═══╝ ██║       ██║    ██╔══██╗██╔══██║██║██║╚██╗██║██╔══╝  ██╔══██╗');
    console.log('  ██║     ██║       ██║    ██║  ██║██║  ██║██║██║ ╚████║███████╗██║  ██║');
    console.log('  ╚═╝     ╚═╝       ╚═╝    ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝╚═╝  ╚═══╝╚══════╝╚═╝  ╚═╝\n');
    console.log(`  🟢 Server läuft auf Port ${PORT}\n`);
    console.log(`  Lokaler Zugriff:   http://localhost:${PORT}`);
    ips.forEach(ip => console.log(`  Netzwerk Zugriff:  http://${ip}:${PORT}  ← andere Geräte`));
    console.log('\n  Beende mit Ctrl+C\n');
});
