#!/usr/bin/env node
/**
 * OpenPlate Extension QA Server — DEV ONLY.
 * NOT included in extension/dist.
 *
 * Usage:  node scripts/qa-server.js
 *   or:   npm run extension:qa
 *
 * Starts two servers:
 *   - Primary:   http://127.0.0.1:7331  (main QA page + downloads)
 *   - Secondary: http://127.0.0.1:7332  (cross-origin download endpoint)
 */

'use strict';

const http = require('http');
const fs   = require('fs');
const path = require('path');

const PRIMARY_PORT   = 7331;
const SECONDARY_PORT = 7332;
const QA_DIR = path.join(__dirname, '..', 'extension', 'qa');

// ---------------------------------------------------------------------------
// Minimal file content helpers
// ---------------------------------------------------------------------------
function makePdfBytes(label) {
  // Smallest valid PDF stub (not a real renderable PDF; just content-type accurate)
  const content = `%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n% ${label}\n`;
  return Buffer.from(content, 'utf-8');
}
function makePngBytes() {
  // Minimal 1×1 white PNG
  return Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108020000009001' +
    '2e000000000c4944415408d76360f8ff0000000200016a1ab00000000049454e44ae426082',
    'hex'
  );
}
function makeBinaryBytes(size, label) {
  const buf = Buffer.alloc(size, 0xab);
  Buffer.from(label).copy(buf, 0);
  return buf;
}

// ---------------------------------------------------------------------------
// Download definitions
// ---------------------------------------------------------------------------
const DOWNLOADS = {
  // 1. Standard PDF — expect rename prompt
  'invoice_october.pdf': {
    mime: 'application/pdf',
    disposition: 'attachment; filename="invoice_october.pdf"',
    body: () => makePdfBytes('invoice_october'),
  },
  // 2. Filename with space — expect rename prompt
  'train ticket.pdf': {
    mime: 'application/pdf',
    disposition: 'attachment; filename="train ticket.pdf"',
    body: () => makePdfBytes('train ticket'),
  },
  // 3. Screenshot-style name — expect rename prompt
  'Screenshot_2024-01-15.png': {
    mime: 'image/png',
    disposition: 'attachment; filename="Screenshot_2024-01-15.png"',
    body: () => makePngBytes(),
  },
  // 4. Already-standard name — expect skip (State D "already standard")
  'document_acme_ENG_2026_11_25.pdf': {
    mime: 'application/pdf',
    disposition: 'attachment; filename="document_acme_ENG_2026_11_25.pdf"',
    body: () => makePdfBytes('already standard'),
  },
  // 5. Executable — expect skip (State D "protected")
  'setup.exe': {
    mime: 'application/octet-stream',
    disposition: 'attachment; filename="setup.exe"',
    body: () => makeBinaryBytes(64, 'MZ'),
  },
  // 6. Double extension — expect rename prompt
  'archive.tar.gz': {
    mime: 'application/gzip',
    disposition: 'attachment; filename="archive.tar.gz"',
    body: () => makeBinaryBytes(128, 'archive'),
  },
  // 7. Very long filename (220 chars) — expect rename prompt
  ['a_'.repeat(100).slice(0, 200) + '_long.pdf']: {
    mime: 'application/pdf',
    disposition: `attachment; filename="${'a_'.repeat(100).slice(0, 200)}_long.pdf"`,
    body: () => makePdfBytes('long'),
  },
  // 8. Unicode filename — expect rename prompt
  'résumé_François.pdf': {
    mime: 'application/pdf',
    disposition: "attachment; filename*=UTF-8''r%C3%A9sum%C3%A9_Fran%C3%A7ois.pdf",
    body: () => makePdfBytes('resume'),
  },
};

// Cross-origin download (served from secondary server)
const CROSS_ORIGIN_DOWNLOADS = {
  'report_crossorigin.pdf': {
    mime: 'application/pdf',
    disposition: 'attachment; filename="report_crossorigin.pdf"',
    body: () => makePdfBytes('cross-origin'),
  },
};

// ---------------------------------------------------------------------------
// Server factory
// ---------------------------------------------------------------------------
function makeServer(downloads, allowOrigin, port) {
  return http.createServer((req, res) => {
    // CORS for cross-origin download tests
    res.setHeader('Access-Control-Allow-Origin', allowOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Range');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // Strip query string
    const urlPath = req.url.split('?')[0];

    // ── Download routes ──────────────────────────────────────────────────
    if (urlPath.startsWith('/download/')) {
      const filename = decodeURIComponent(urlPath.slice('/download/'.length));
      const def = downloads[filename];
      if (!def) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
        return;
      }
      const body = def.body();
      res.writeHead(200, {
        'Content-Type': def.mime,
        'Content-Disposition': def.disposition,
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
      });
      res.end(body);
      return;
    }

    // ── Batch download route (triggers N files in sequence) ───────────────
    if (urlPath === '/batch') {
      const count = 5;
      const names = Array.from({ length: count }, (_, i) => `batch_file_${i + 1}.pdf`);
      const bodyLines = names.map(
        (n) => `<a href="/download-batch/${encodeURIComponent(n)}" download="${n}">batch ${n}</a>`
      );
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(`<!doctype html><html><body>${bodyLines.join('<br>')}<script>
        // Auto-trigger all batch downloads
        document.querySelectorAll('a').forEach((a,i)=>setTimeout(()=>a.click(),i*200));
      </script></body></html>`);
      return;
    }

    if (urlPath.startsWith('/download-batch/')) {
      const filename = decodeURIComponent(urlPath.slice('/download-batch/'.length));
      const body = makePdfBytes(`batch:${filename}`);
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
      });
      res.end(body);
      return;
    }

    // ── Blob download (served as inline so JS can createObjectURL) ────────
    if (urlPath === '/blob-data') {
      const body = makePdfBytes('blob');
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline',
        'Content-Length': body.length,
      });
      res.end(body);
      return;
    }

    // ── QA HTML page (primary only) ───────────────────────────────────────
    if (urlPath === '/' || urlPath === '/index.html') {
      const htmlPath = path.join(QA_DIR, 'index.html');
      if (!fs.existsSync(htmlPath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('QA page not found — expected at extension/qa/index.html');
        return;
      }
      const html = fs.readFileSync(htmlPath, 'utf-8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  });
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
const primary   = makeServer(DOWNLOADS,              '*', PRIMARY_PORT);
const secondary = makeServer(CROSS_ORIGIN_DOWNLOADS, `http://127.0.0.1:${PRIMARY_PORT}`, SECONDARY_PORT);

primary.listen(PRIMARY_PORT, '127.0.0.1', () => {
  console.log(`[OpenPlate QA] Primary   → http://127.0.0.1:${PRIMARY_PORT}`);
});
secondary.listen(SECONDARY_PORT, '127.0.0.1', () => {
  console.log(`[OpenPlate QA] Secondary → http://127.0.0.1:${SECONDARY_PORT}  (cross-origin)`);
  console.log('[OpenPlate QA] Press Ctrl+C to stop.');
});

process.on('SIGINT', () => {
  primary.close();
  secondary.close();
  process.exit(0);
});
