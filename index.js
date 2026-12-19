const express = require('express');
const http = require('node:http');
const path = require('node:path');
const { server: wisp } = require('@mercuryworkshop/wisp-js/server');

const app = express();
const PORT = process.env.PORT || 7860;
const HOST = '0.0.0.0';

const ultravioletPath = path.join(__dirname, 'node_modules', '@titaniumnetwork-dev', 'ultraviolet', 'dist');
const bareMuxPath = path.join(__dirname, 'node_modules', '@mercuryworkshop', 'bare-mux', 'dist');
const epoxyPath = path.join(__dirname, 'node_modules', '@mercuryworkshop', 'epoxy-transport', 'dist');

console.log('[Server] Serving Ultraviolet assets from:', ultravioletPath);

// Global Security & SW Scope headers
app.use((req, res, next) => {
  res.setHeader('Service-Worker-Allowed', '/');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  next();
});

// Serve root Service Worker with no-cache headers
app.get('/sw.js', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.sendFile(path.join(__dirname, 'public', 'sw.js'));
});

// Serve custom Ultraviolet Config if available in public directory
app.get('/uv/uv.config.js', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.sendFile(path.join(__dirname, 'public', 'uv', 'uv.config.js'));
});

// Serve static assets from dependencies
app.use('/uv/', express.static(ultravioletPath));
app.use('/baremux/', express.static(bareMuxPath));
app.use('/epoxy/', express.static(epoxyPath));

// Serve public static assets
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);

// Handle Wisp WebSocket upgrades
server.on('upgrade', (req, socket, head) => {
  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (reqUrl.pathname.startsWith('/wisp/')) {
      wisp.routeRequest(req, socket, head);
    } else {
      socket.destroy();
    }
  } catch (err) {
    socket.destroy();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Ultraviolet Proxy running at http://${HOST}:${PORT}`);
});

