#!/usr/bin/env node
/**
 * Zero-dependency Chrome CDP tool (Node 22+/26+ with built-in fetch & WebSocket)
 * Captures 2.5x Retina screenshots of real authoritative webpages, dismisses
 * common cookie overlays, strictly skips CAPTCHA/anti-bot/403 pages, scrolls
 * the best centered occurrence of a target keyword into view, measures its
 * exact CSS viewport bounding box, and writes a Remotion-ready pressManifest.json.
 *
 * Usage:
 *   node capture_press_anchor.mjs \
 *     --keyword "XJTLU" \
 *     --targets targets.json \
 *     --out-dir public/assets/press \
 *     --manifest src/pressManifest.json \
 *     [--port 9342]
 *
 * targets.json format:
 *   [
 *     {
 *       "id": "wiki_en",
 *       "label": "WIKIPEDIA",
 *       "url": "https://en.wikipedia.org/wiki/...",
 *       "darkMode": false,
 *       "preferCentered": true,
 *       "preferBodyCentered": false,
 *       "grade": "warm_paper",
 *       "frames": 6,
 *       "preScript": ""
 *     }
 *   ]
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const DEFAULT_CHROME_MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const VIEWPORT_W = 1440;
const VIEWPORT_H = 900;

function parseArgs(argv) {
  const args = { port: 9342, chrome: process.env.CHROME_PATH || DEFAULT_CHROME_MAC };
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i];
    const val = argv[i + 1];
    if (key === '--keyword') { args.keyword = val; i++; }
    else if (key === '--targets') { args.targets = val; i++; }
    else if (key === '--out-dir') { args.outDir = val; i++; }
    else if (key === '--manifest') { args.manifest = val; i++; }
    else if (key === '--port') { args.port = Number(val); i++; }
    else if (key === '--chrome') { args.chrome = val; i++; }
  }
  if (!args.keyword || !args.targets || !args.outDir || !args.manifest) {
    console.error('Usage: node capture_press_anchor.mjs --keyword <TOKEN> --targets <targets.json> --out-dir <dir> --manifest <manifest.json>');
    process.exit(1);
  }
  return args;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForChrome(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return await res.json();
    } catch {}
    await sleep(250);
  }
  throw new Error('Chrome CDP failed to start (ensure local port & network access are permitted)');
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, 28000);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws?.close(); } catch {}
  }
}

async function captureOne(cdp, target, keyword, outDir, assetPrefix) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: VIEWPORT_W,
    height: VIEWPORT_H,
    deviceScaleFactor: 2.5,
    mobile: false,
  });

  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: target.darkMode ? 'dark' : 'light' }],
  });

  await cdp.send('Page.navigate', { url: target.url });
  await sleep(target.loadWaitMs || 4800);

  if (target.preScript) {
    await cdp.send('Runtime.evaluate', {
      expression: `(function(){ ${target.preScript} })()`,
      returnByValue: true,
    });
    await sleep(1000);
  }

  const kwJson = JSON.stringify(keyword);
  const kwLen = keyword.length;

  const prepExpr = `(function() {
    const KW = ${kwJson};
    const text = (document.body && document.body.innerText) ? document.body.innerText : '';
    const lower = text.toLowerCase();
    const blockedWords = [
      'just a moment',
      'verify you are human',
      'attention required',
      'access denied',
      'enable javascript and cookies',
      'captcha',
      '403 forbidden'
    ];
    if (text.trim().length < 150) return { ok: false, reason: 'empty_page', host: location.hostname };
    for (const bw of blockedWords) {
      if (lower.includes(bw) && text.length < 3000) {
        return { ok: false, reason: 'blocked:' + bw, host: location.hostname };
      }
    }

    // Hide common fixed cookie/consent banners without altering article layout
    const selectors = [
      '[id*="cookie" i]', '[class*="cookie" i]',
      '[id*="consent" i]', '[class*="consent" i]',
      '[id*="onetrust" i]', '.fc-consent-root'
    ];
    for (const sel of selectors) {
      document.querySelectorAll(sel).forEach((el) => {
        const st = getComputedStyle(el);
        if (st.position === 'fixed' || st.position === 'sticky' || Number(st.zIndex) > 50) {
          el.style.display = 'none';
        }
      });
    }

    const preferBodyCentered = ${Boolean(target.preferBodyCentered)};
    const preferCentered = ${target.preferCentered !== false};

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const candidates = [];
    let node;
    while ((node = walker.nextNode())) {
      const val = node.nodeValue || '';
      if (!val.includes(KW)) continue;
      const parent = node.parentElement;
      if (!parent) continue;
      const tag = parent.tagName;
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE', 'OPTION', 'TEXTAREA'].includes(tag)) continue;
      if (parent.closest('nav, header, footer, [role="navigation"]')) continue;
      const st = getComputedStyle(parent);
      if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) < 0.5) continue;

      let idx = val.indexOf(KW);
      while (idx !== -1) {
        const range = document.createRange();
        range.setStart(node, idx);
        range.setEnd(node, idx + ${kwLen});
        const rect = range.getBoundingClientRect();
        if (rect.width >= 18 && rect.height >= 12 && rect.width <= 650) {
          const fs = parseFloat(st.fontSize) || 16;
          const isHeading = /^H[1-3]$/.test(tag) || fs >= 26;
          const absY = rect.top + window.scrollY;
          const distFromCenterX = Math.abs((rect.left + rect.width / 2) - ${VIEWPORT_W} / 2);
          let score = 0;
          if (preferBodyCentered) {
            if (isHeading) score -= 200;
            score += (rect.left >= 360 && rect.left <= 1050) ? 260 : -120;
            score += Math.max(0, 120 - distFromCenterX * 0.25);
            if (absY < 2600) score += 80;
          } else {
            score += Math.min(fs * 2.2, 120);
            if (isHeading && !preferCentered) score += 90;
            if (rect.left >= 350 && rect.left <= 1020) score += preferCentered ? 180 : 60;
            score += absY < 1600 ? 90 : absY < 3200 ? 40 : 0;
          }
          candidates.push({
            absY,
            score,
            parentText: (parent.innerText || '').slice(0, 80),
          });
        }
        idx = val.indexOf(KW, idx + ${kwLen});
      }
    }

    if (!candidates.length) return { ok: false, reason: 'no_keyword_token', host: location.hostname };
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];
    window.scrollTo({ top: Math.max(0, best.absY - ${VIEWPORT_H} * 0.44), behavior: 'instant' });
    return { ok: true, chosenParentText: best.parentText };
  })()`;

  const prepRes = await cdp.send('Runtime.evaluate', { expression: prepExpr, returnByValue: true });
  const prep = prepRes.result?.value;
  if (!prep || !prep.ok) return prep || { ok: false, reason: 'prep_failed' };

  await sleep(target.scrollWaitMs || 900);

  // Re-measure exact visible bounding box strictly inside current viewport
  const measureExpr = `(function() {
    const KW = ${kwJson};
    const targetText = ${JSON.stringify(prep.chosenParentText)};
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let bestRect = null;
    let bestScore = -1e9;
    let bestFs = 16;
    let node;
    while ((node = walker.nextNode())) {
      const val = node.nodeValue || '';
      if (!val.includes(KW)) continue;
      const parent = node.parentElement;
      if (!parent || parent.closest('nav, header, footer, [role="navigation"]')) continue;
      const st = getComputedStyle(parent);
      if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) < 0.5) continue;

      let idx = val.indexOf(KW);
      while (idx !== -1) {
        const range = document.createRange();
        range.setStart(node, idx);
        range.setEnd(node, idx + ${kwLen});
        const rect = range.getBoundingClientRect();
        if (rect.width >= 18 && rect.height >= 12 &&
            rect.top >= 60 && rect.bottom <= ${VIEWPORT_H} - 40 &&
            rect.left >= 20 && rect.right <= ${VIEWPORT_W} - 20) {
          const fs = parseFloat(st.fontSize) || 16;
          const matchBonus = (parent.innerText || '').slice(0, 80) === targetText ? 500 : 0;
          const centerYBonus = 100 - Math.abs((rect.top + rect.height / 2) - ${VIEWPORT_H} * 0.44) * 0.2;
          const score = matchBonus + centerYBonus + Math.min(fs, 80);
          if (score > bestScore) {
            bestScore = score;
            bestRect = {
              x: Number(rect.left.toFixed(2)),
              y: Number(rect.top.toFixed(2)),
              w: Number(rect.width.toFixed(2)),
              h: Number(rect.height.toFixed(2)),
            };
            bestFs = fs;
          }
        }
        idx = val.indexOf(KW, idx + ${kwLen});
      }
    }
    if (!bestRect) return { ok: false, reason: 'not_in_viewport', host: location.hostname };

    const bg = getComputedStyle(document.body).backgroundColor || 'rgb(255,255,255)';
    const m = bg.match(/\\d+/g);
    const lum = m ? (0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2]) : 255;

    return {
      ok: true,
      host: location.hostname.replace(/^www\\./, ''),
      title: document.title,
      finalUrl: location.href,
      fontSize: Number(bestFs.toFixed(2)),
      nativeDark: lum < 110,
      viewport: { w: ${VIEWPORT_W}, h: ${VIEWPORT_H} },
      box: bestRect,
    };
  })()`;

  const mRes = await cdp.send('Runtime.evaluate', { expression: measureExpr, returnByValue: true });
  const info = mRes.result?.value;
  if (!info || !info.ok) return info || { ok: false, reason: 'measure_failed' };

  const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `${target.id}.png`), Buffer.from(shot.data, 'base64'));

  return {
    ok: true,
    entry: {
      id: target.id,
      label: target.label || info.host.toUpperCase(),
      file: `${assetPrefix}/${target.id}.png`,
      host: info.host,
      title: info.title,
      fontSize: info.fontSize,
      nativeDark: info.nativeDark,
      grade: target.grade || (info.nativeDark ? 'native_dark' : 'warm_paper'),
      frames: target.frames || 6,
      viewport: info.viewport,
      box: info.box,
    },
  };
}

async function main() {
  const args = parseArgs(process.argv);
  const targets = JSON.parse(fs.readFileSync(args.targets, 'utf8'));
  const assetPrefix = args.outDir.includes('public/')
    ? args.outDir.split('public/')[1].replace(/^\/+|\/+$/g, '')
    : 'assets/press';

  const existing = fs.existsSync(args.manifest)
    ? JSON.parse(fs.readFileSync(args.manifest, 'utf8'))
    : [];
  const byId = new Map(existing.map((e) => [e.id, e]));

  const userDataDir = `/tmp/chrome-press-anchor-${Date.now()}`;
  const chrome = spawn(args.chrome, [
    '--headless=new',
    `--remote-debugging-port=${args.port}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `--window-size=${VIEWPORT_W},${VIEWPORT_H}`,
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });

  try {
    await waitForChrome(args.port);
    const list = await (await fetch(`http://127.0.0.1:${args.port}/json/list`)).json();
    const pageTarget = list.find((t) => t.type === 'page') || list[0];
    const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Network.setUserAgentOverride', {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    });

    for (const t of targets) {
      console.log(`Capturing ${t.id} (${t.label || t.url})...`);
      try {
        const res = await captureOne(cdp, t, args.keyword, args.outDir, assetPrefix);
        if (res.ok) {
          byId.set(res.entry.id, res.entry);
          const b = res.entry.box;
          console.log(`  OK ${t.id}.png | dark=${res.entry.nativeDark} | font=${Math.round(res.entry.fontSize)}px | box=(${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.w)}x${Math.round(b.h)})`);
        } else {
          console.log(`  SKIPPED ${t.id}: ${res.reason}`);
        }
      } catch (err) {
        console.log(`  ERR ${t.id}: ${err.message}`);
      }
    }

    cdp.close();
  } finally {
    chrome.kill('SIGTERM');
    await sleep(400);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }

  const merged = Array.from(byId.values());
  fs.mkdirSync(path.dirname(args.manifest), { recursive: true });
  fs.writeFileSync(args.manifest, JSON.stringify(merged, null, 2));
  console.log(`\nDONE! Saved ${merged.length} entries -> ${args.manifest}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
