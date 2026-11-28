const { app, BrowserWindow, shell, net, nativeImage, globalShortcut, screen } = require('electron');
const path = require('path');
const http = require('http');
const fs = require('fs');
const Module = require('module');
const { spawn } = require('child_process');

const PORT = String(process.env.PORT || 3000);
const ASSOCIATED_EXTS = new Set(['.post', '.themes', '.psplugin', '.bbcode']);
let mainWindow = null;
let overlayWindow = null;
let overlayActiveBaseUrl = null;
let devServerProcess = null;
let backendError = null;
let lastSyncedThemeStamp = 0;

let overlayRuntimeState = {
  armed: false,
  autoHideInApp: true,
  alwaysOnTop: true,
  hotkey: 'Ctrl+Alt+Shift+P',
  registeredAccelerator: '',
  expanded: false,
};

if (process.platform === 'win32') {
  app.setAppUserModelId('com.aensy77.postprostudio');
}

function resolveActiveThemeWindowIcon() {
  const userDataDir = app.getPath('userData');
  const candidates = [
    path.join(userDataDir, 'windows-icons', 'icon.png'),
    path.join(userDataDir, 'windows-icons', 'icon.ico'),
    path.join(__dirname, 'windows-icons', 'icon.png'),
    path.join(__dirname, 'windows-icons', 'icon.ico'),
    path.join(process.resourcesPath || '', 'icons', 'icon.png'),
    path.join(process.resourcesPath || '', 'icons', 'icon.ico'),
    path.join(__dirname, 'build', 'icon.png'),
    path.join(__dirname, 'build', 'icon.ico'),
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) {
      const img = nativeImage.createFromPath(p);
      if (!img.isEmpty()) return img;
    }
  }
  return undefined;
}

function extractAssociatedFileFromArgv(argv) {
  if (!Array.isArray(argv)) return null;
  for (const rawArg of argv) {
    if (typeof rawArg !== 'string' || rawArg.startsWith('-')) continue;
    const ext = path.extname(rawArg).toLowerCase();
    if (ASSOCIATED_EXTS.has(ext) && fs.existsSync(rawArg)) {
      return rawArg;
    }
  }
  return null;
}

async function queueAssociatedFileToBackend(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return;
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > 5 * 1024 * 1024) return;
    const content = fs.readFileSync(filePath, 'utf8');
    const payload = JSON.stringify({
      fileName: path.basename(filePath),
      ext: path.extname(filePath).toLowerCase(),
      content,
    });

    await new Promise((resolve) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: Number(PORT),
          path: '/api/associated-file/queue',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
          },
        },
        (res) => {
          res.resume();
          resolve();
        }
      );
      req.on('error', () => resolve());
      req.write(payload);
      req.end();
    });

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents
        .executeJavaScript('window.dispatchEvent(new CustomEvent("postpro:associated-file-ready"));')
        .catch(() => {});
    }
  } catch (err) {
    console.error('[PostPro Associated File Error]:', err);
  }
}

function startThemeIconWatcher() {
  const watchTargets = [
    path.join(app.getPath('userData'), 'windows-icons', 'active-theme-icons.json'),
    path.join(__dirname, 'windows-icons', 'active-theme-icons.json'),
  ];

  setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    for (const metaPath of watchTargets) {
      if (!fs.existsSync(metaPath)) continue;
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        if (meta && typeof meta.updatedAt === 'number' && meta.updatedAt > lastSyncedThemeStamp) {
          lastSyncedThemeStamp = meta.updatedAt;
          const nextImg = resolveActiveThemeWindowIcon();
          if (nextImg) {
            mainWindow.setIcon(nextImg);
          }
        }
      } catch {
        // ignore transient write reads
      }
    }
  }, 1200);
}

function toElectronAccelerator(combo) {
  return String(combo || 'Ctrl+Alt+Shift+P')
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => (/^(ctrl|control|mod)$/i.test(p) ? 'CommandOrControl' : p))
    .join('+');
}

function httpRequestLocalJson(method, apiPath, bodyObj) {
  return new Promise((resolve) => {
    const payload = bodyObj ? JSON.stringify(bodyObj) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: Number(PORT),
        path: apiPath,
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            }
          : undefined,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch {
            resolve(null);
          }
        });
      }
    );
    req.on('error', () => resolve(null));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(null);
    });
    if (payload) req.write(payload);
    req.end();
  });
}

function ensureOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) return overlayWindow;
  if (!overlayActiveBaseUrl) return null;

  const display = screen.getPrimaryDisplay();
  const work = display.workArea;
  const startX = Math.max(work.x + 12, work.x + work.width - 104);
  const startY = Math.max(work.y + 12, work.y + Math.round(work.height * 0.18));

  overlayWindow = new BrowserWindow({
    width: 82,
    height: 82,
    x: startX,
    y: startY,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: Boolean(overlayRuntimeState.alwaysOnTop),
    hasShadow: false,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (overlayRuntimeState.alwaysOnTop) {
    overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  }

  const sep = overlayActiveBaseUrl.includes('?') ? '&' : '?';
  overlayWindow.loadURL(`${overlayActiveBaseUrl}${sep}miniOverlay=1`);
  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });
  return overlayWindow;
}

function showOverlayWindow() {
  const win = ensureOverlayWindow();
  if (!win) return;
  if (overlayRuntimeState.alwaysOnTop) {
    win.setAlwaysOnTop(true, 'screen-saver');
  } else {
    win.setAlwaysOnTop(false);
  }
  if (!win.isVisible()) {
    win.showInactive();
  }
}

function hideOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
    overlayWindow.hide();
  }
}

function resizeOverlayWindow(expanded) {
  overlayRuntimeState.expanded = Boolean(expanded);
  const win = ensureOverlayWindow();
  if (!win) return;
  const bounds = win.getBounds();
  const display = screen.getDisplayMatching(bounds);
  const work = display.workArea;
  const targetW = expanded ? 368 : 82;
  const targetH = expanded ? 450 : 82;
  const clampedX = Math.max(work.x + 8, Math.min(work.x + work.width - targetW - 8, bounds.x));
  const clampedY = Math.max(work.y + 8, Math.min(work.y + work.height - targetH - 8, bounds.y));
  win.setBounds({ x: clampedX, y: clampedY, width: targetW, height: targetH });
}

function syncOverlayGlobalHotkey(hotkeyStr) {
  const acc = toElectronAccelerator(hotkeyStr || 'Ctrl+Alt+Shift+P');
  if (!acc || acc === overlayRuntimeState.registeredAccelerator) return;

  if (overlayRuntimeState.registeredAccelerator) {
    try {
      globalShortcut.unregister(overlayRuntimeState.registeredAccelerator);
    } catch {
      // ignore
    }
  }

  try {
    const ok = globalShortcut.register(acc, () => {
      if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
        overlayRuntimeState.armed = false;
        hideOverlayWindow();
        void httpRequestLocalJson('POST', '/api/mini-overlay/command', {
          type: 'set-config',
          payload: { enabled: false },
          ts: Date.now(),
        });
      } else {
        overlayRuntimeState.armed = true;
        showOverlayWindow();
        void httpRequestLocalJson('POST', '/api/mini-overlay/command', {
          type: 'set-config',
          payload: { enabled: true },
          ts: Date.now(),
        });
      }
    });
    if (ok) {
      overlayRuntimeState.registeredAccelerator = acc;
      overlayRuntimeState.hotkey = hotkeyStr;
    }
  } catch (err) {
    console.error('[PostPro GlobalShortcut Error]:', err);
  }
}

function startOverlayBridgeLoop() {
  syncOverlayGlobalHotkey(overlayRuntimeState.hotkey);
  setInterval(async () => {
    if (!overlayActiveBaseUrl) return;
    const res = await httpRequestLocalJson('GET', '/api/mini-overlay/electron-actions');
    if (!res || !res.ok) return;

    if (res.config && typeof res.config === 'object') {
      if (typeof res.config.hotkey === 'string' && res.config.hotkey.trim()) {
        syncOverlayGlobalHotkey(res.config.hotkey.trim());
      }
      if (typeof res.config.autoHideInApp === 'boolean') {
        overlayRuntimeState.autoHideInApp = res.config.autoHideInApp;
      }
      if (typeof res.config.alwaysOnTop === 'boolean') {
        overlayRuntimeState.alwaysOnTop = res.config.alwaysOnTop;
        if (overlayWindow && !overlayWindow.isDestroyed()) {
          overlayWindow.setAlwaysOnTop(
            Boolean(overlayRuntimeState.alwaysOnTop),
            overlayRuntimeState.alwaysOnTop ? 'screen-saver' : 'normal'
          );
        }
      }
      if (typeof res.config.enabled === 'boolean') {
        overlayRuntimeState.armed = res.config.enabled;
      }
    }

    if (Array.isArray(res.actions)) {
      for (const item of res.actions) {
        if (!item || !item.action) continue;
        if (item.action === 'move' && item.payload) {
          const win = ensureOverlayWindow();
          if (win) {
            const [curX, curY] = win.getPosition();
            const bounds = win.getBounds();
            const display = screen.getDisplayMatching(bounds);
            const work = display.workArea;
            const nextX = Math.max(
              work.x,
              Math.min(work.x + work.width - bounds.width, curX + (item.payload.dx || 0))
            );
            const nextY = Math.max(
              work.y,
              Math.min(work.y + work.height - bounds.height, curY + (item.payload.dy || 0))
            );
            win.setPosition(nextX, nextY);
          }
        } else if (item.action === 'expand') {
          resizeOverlayWindow(true);
        } else if (item.action === 'collapse') {
          resizeOverlayWindow(false);
        } else if (item.action === 'close-manual') {
          overlayRuntimeState.armed = false;
          hideOverlayWindow();
        } else if (item.action === 'open-now') {
          overlayRuntimeState.armed = true;
          showOverlayWindow();
        } else if (item.action === 'always-on-top' && item.payload) {
          overlayRuntimeState.alwaysOnTop = Boolean(item.payload.value);
          if (overlayWindow && !overlayWindow.isDestroyed()) {
            overlayWindow.setAlwaysOnTop(
              overlayRuntimeState.alwaysOnTop,
              overlayRuntimeState.alwaysOnTop ? 'screen-saver' : 'normal'
            );
          }
        }
      }
    }
  }, 150);
}

function checkSingleUrl(urlStr) {
  return new Promise((resolve) => {
    const req = http.get(urlStr, (res) => {
      res.resume();
      resolve(res.statusCode && res.statusCode < 500 ? urlStr : null);
    });
    req.on('error', () => resolve(null));
    req.setTimeout(600, () => {
      req.destroy();
      resolve(null);
    });
  });
}

async function checkServerReady() {
  const ipv4Url = await checkSingleUrl(`http://127.0.0.1:${PORT}`);
  if (ipv4Url) return ipv4Url;
  const localUrl = await checkSingleUrl(`http://localhost:${PORT}`);
  if (localUrl) return localUrl;
  return null;
}

async function waitForServer(maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i++) {
    const readyUrl = await checkServerReady();
    if (readyUrl) return readyUrl;
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
}

function redirectAsarWritesToUserData(userDataDir) {
  const mapAsarPath = (targetPath) => {
    if (typeof targetPath !== 'string') return targetPath;
    const normalized = targetPath.replace(/\\/g, '/');
    const asarMarker = '.asar/';
    const idx = normalized.toLowerCase().indexOf(asarMarker);
    if (idx !== -1) {
      const relativeSubPath = normalized.slice(idx + asarMarker.length);
      return path.join(userDataDir, relativeSubPath);
    }
    return targetPath;
  };

  const origMkdirSync = fs.mkdirSync;
  fs.mkdirSync = function (p, opts) {
    return origMkdirSync.call(fs, mapAsarPath(p), opts);
  };

  const origWriteFileSync = fs.writeFileSync;
  fs.writeFileSync = function (p, data, opts) {
    const mapped = mapAsarPath(p);
    if (typeof mapped === 'string') {
      origMkdirSync.call(fs, path.dirname(mapped), { recursive: true });
    }
    return origWriteFileSync.call(fs, mapped, data, opts);
  };

  const origAppendFileSync = fs.appendFileSync;
  fs.appendFileSync = function (p, data, opts) {
    const mapped = mapAsarPath(p);
    if (typeof mapped === 'string') {
      origMkdirSync.call(fs, path.dirname(mapped), { recursive: true });
    }
    return origAppendFileSync.call(fs, mapped, data, opts);
  };

  if (fs.promises) {
    const origMkdir = fs.promises.mkdir;
    fs.promises.mkdir = function (p, opts) {
      return origMkdir.call(fs.promises, mapAsarPath(p), opts);
    };

    const origWriteFile = fs.promises.writeFile;
    fs.promises.writeFile = async function (p, data, opts) {
      const mapped = mapAsarPath(p);
      if (typeof mapped === 'string') {
        await origMkdir.call(fs.promises, path.dirname(mapped), { recursive: true });
      }
      return origWriteFile.call(fs.promises, mapped, data, opts);
    };
  }
}

function patchOutgoingFetchHeaders() {
  const originalFetch = globalThis.fetch;
  if (typeof originalFetch !== 'function') return;

  globalThis.fetch = async function (input, init = {}) {
    const isReqObj = typeof Request !== 'undefined' && input instanceof Request;
    const urlStr = typeof input === 'string'
      ? input
      : (input && typeof input.url === 'string' ? input.url : '');
    const method = (init.method || (isReqObj ? input.method : 'GET')).toUpperCase();

    const headers = new Headers(init.headers || (isReqObj ? input.headers : undefined));

    const ua = headers.get('user-agent');
    if (!ua || ua.toLowerCase().includes('node') || ua.toLowerCase().includes('undici')) {
      headers.set(
        'User-Agent',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      );
    }

    if (!headers.has('accept')) {
      headers.set('Accept', 'application/json, text/plain, */*');
    }
    if (!headers.has('accept-language')) {
      headers.set('Accept-Language', 'es-ES,es;q=0.9,en;q=0.8');
    }

    // Elimina Origin y Referer para que la API los trate como petición directa sin bloqueo CSRF/WAF
    headers.delete('origin');
    headers.delete('referer');

    let bodyToSend = undefined;
    if (method !== 'GET' && method !== 'HEAD') {
      const rawBody = init.body !== undefined ? init.body : (isReqObj ? input.body : undefined);
      if (rawBody !== undefined && rawBody !== null) {
        if (typeof FormData !== 'undefined' && rawBody instanceof FormData) {
          const tempResp = new Response(rawBody);
          const contentType = tempResp.headers.get('content-type');
          if (contentType) headers.set('Content-Type', contentType);
          bodyToSend = Buffer.from(await tempResp.arrayBuffer());
        } else if (rawBody instanceof URLSearchParams) {
          bodyToSend = rawBody.toString();
          if (!headers.has('content-type')) {
            headers.set('Content-Type', 'application/x-www-form-urlencoded;charset=UTF-8');
          }
        } else if (isReqObj && init.body === undefined) {
          bodyToSend = Buffer.from(await input.arrayBuffer());
        } else {
          bodyToSend = rawBody;
        }
      }
    }

    // Usa el motor de red nativo de Chromium (electron.net.fetch) para evitar bloqueos TLS de Cloudflare
    if (net && typeof net.fetch === 'function' && urlStr.startsWith('http')) {
      const plainHeaders = {};
      headers.forEach((value, key) => {
        plainHeaders[key] = value;
      });
      return net.fetch(urlStr, {
        method,
        headers: plainHeaders,
        body: bodyToSend,
        redirect: init.redirect || 'follow'
      });
    }

    return originalFetch.call(this, input, { ...init, headers });
  };
}

async function startBackend() {
  try {
    patchOutgoingFetchHeaders();

    if (app.isPackaged) {
      process.env.PORT = PORT;
      process.env.NODE_ENV = 'production';

      // Usa AppData\Roaming\PostPro Studio como directorio escribible para configs y subidas
      const userDataDir = app.getPath('userData');
      fs.mkdirSync(userDataDir, { recursive: true });
      process.chdir(userDataDir);
      redirectAsarWritesToUserData(userDataDir);

      // Intercepta require('vite') en producción para que server.cjs no falle al no incluir devDependencies
      const originalLoad = Module._load;
      Module._load = function (request, parent, isMain) {
        if (request === 'vite') {
          return {
            createServer: async () => ({
              middlewares: (req, res, next) => next(),
              transformIndexHtml: async (_url, html) => html
            })
          };
        }
        return originalLoad.apply(this, arguments);
      };

      const rootServerPath = path.join(__dirname, 'server.cjs');
      const legacyServerPath = path.join(__dirname, 'dist', 'server.js');
      if (fs.existsSync(rootServerPath)) {
        require(rootServerPath);
      } else if (fs.existsSync(legacyServerPath)) {
        require(legacyServerPath);
      } else {
        throw new Error('No se encontró server.cjs en el paquete compilado.');
      }
      return;
    }

    const alreadyRunning = await checkServerReady();
    if (!alreadyRunning) {
      const tsxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
      devServerProcess = spawn(tsxCmd, ['tsx', path.join(__dirname, 'server.ts')], {
        env: { ...process.env, PORT },
        stdio: 'inherit'
      });
    }
  } catch (err) {
    backendError = err;
    console.error('[PostPro Backend Error]:', err);
  }
}

function createMainWindow() {
  const initialIcon = resolveActiveThemeWindowIcon();
  mainWindow = new BrowserWindow({
    width: 1520,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    show: true,
    center: true,
    title: 'PostPro Studio — Windows Edition',
    backgroundColor: '#0b0e14',
    autoHideMenuBar: true,
    ...(initialIcon ? { icon: initialIcon } : {}),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  const bootHtml = `
    <!DOCTYPE html>
    <html>
    <body style="margin:0;background:#0b0e14;color:#00f0ff;font-family:'Segoe UI',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;">
      <div style="font-size:24px;font-weight:800;letter-spacing:2px;">◈ POSTPRO STUDIO</div>
      <div style="margin-top:10px;font-size:12px;color:#94a3b8;font-family:Consolas,monospace;">Iniciando motor gráfico y servicios locales...</div>
    </body>
    </html>
  `;
  mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(bootHtml)}`);
  mainWindow.show();
  mainWindow.focus();

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('focus', () => {
    if (overlayRuntimeState.autoHideInApp) {
      hideOverlayWindow();
    }
  });

  mainWindow.on('blur', () => {
    if (overlayRuntimeState.armed && overlayRuntimeState.autoHideInApp) {
      showOverlayWindow();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.destroy();
      overlayWindow = null;
    }
  });
}

process.on('uncaughtException', (err) => {
  backendError = err;
  console.error('[Uncaught Exception]:', err);
});

process.on('unhandledRejection', (reason) => {
  backendError = reason instanceof Error ? reason : new Error(String(reason));
  console.error('[Unhandled Rejection]:', reason);
});

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    const associatedFile = extractAssociatedFileFromArgv(commandLine);
    if (associatedFile) {
      void queueAssociatedFileToBackend(associatedFile);
    }
  });

  app.whenReady().then(async () => {
    const initialAssociatedFile = extractAssociatedFileFromArgv(process.argv);
    createMainWindow();
    startThemeIconWatcher();

    await startBackend();
    const activeUrl = await waitForServer();

    if (!mainWindow) return;

    if (activeUrl) {
      overlayActiveBaseUrl = activeUrl;
      if (initialAssociatedFile) {
        await queueAssociatedFileToBackend(initialAssociatedFile);
      }
      mainWindow.loadURL(activeUrl);
      startOverlayBridgeLoop();
    } else {
      const errDetail = backendError
        ? (backendError.stack || backendError.message)
        : `El servidor local en puerto ${PORT} no respondió a tiempo.`;
      mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`<body style="background:#0b0e14;color:#ff0055;font-family:Consolas,monospace;padding:32px;"><h2>Error al iniciar el servidor backend local (Puerto ${PORT})</h2><pre style="color:#e2e8f0;white-space:pre-wrap;background:#111622;padding:16px;border-radius:8px;border:1px solid #243044;">${errDetail}</pre></body>`)}`);
    }
  });
}

app.on('will-quit', () => {
  try {
    globalShortcut.unregisterAll();
  } catch {
    // ignore
  }
});

app.on('window-all-closed', () => {
  if (devServerProcess) {
    devServerProcess.kill();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
