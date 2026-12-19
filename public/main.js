import { BareMuxConnection } from "/baremux/index.mjs";

let loaderTimeout = null;

const statusBadge = document.getElementById('statusBadge');
const statusText = document.getElementById('statusText');
const searchSection = document.getElementById('searchSection');
const browserContainer = document.getElementById('browserContainer');
const searchForm = document.getElementById('searchForm');
const urlInput = document.getElementById('urlInput');
const launchBtn = document.getElementById('launchBtn');
const browserAddressInput = document.getElementById('browserAddressInput');
const proxyIframe = document.getElementById('proxyIframe');
const iframeLoader = document.getElementById('iframeLoader');

// Disable navigation inputs while initializing
urlInput.disabled = true;
launchBtn.disabled = true;
urlInput.placeholder = 'Initializing Ultraviolet proxy...';

// Toolbar buttons
const btnHome = document.getElementById('btnHome');
const btnBack = document.getElementById('btnBack');
const btnForward = document.getElementById('btnForward');
const btnReload = document.getElementById('btnReload');
const btnFullscreen = document.getElementById('btnFullscreen');

// Loader helpers
function showLoader() {
  iframeLoader.classList.remove('hidden');
  if (loaderTimeout) clearTimeout(loaderTimeout);
  loaderTimeout = setTimeout(() => {
    iframeLoader.classList.add('hidden');
  }, 10000);
}

function hideLoader() {
  if (loaderTimeout) clearTimeout(loaderTimeout);
  iframeLoader.classList.add('hidden');
}

// Initialize Proxy Engine
async function initProxy() {
  try {
    statusText.textContent = 'Registering SW...';

    // 1. Register Service Worker
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      if (!navigator.serviceWorker.controller) {
        statusText.textContent = 'Activating worker...';
        await new Promise((resolve) => {
          navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
          setTimeout(() => location.reload(), 500);
        });
      }
    }

    statusText.textContent = 'Setting transport...';

    // 2. Connect BareMux to Wisp backend via Epoxy
    const connection = new BareMuxConnection("/baremux/worker.js");
    const wispProtocol = location.protocol === "https:" ? "wss://" : "ws://";
    const wispUrl = `${wispProtocol}${location.host}/wisp/`;

    await connection.setTransport("/epoxy/index.mjs", [{ wisp: wispUrl }]);

    // Enable navigation inputs once initialized
    urlInput.disabled = false;
    launchBtn.disabled = false;
    urlInput.placeholder = 'Search with DuckDuckGo or enter a URL (e.g. example.com)...';

    statusBadge.classList.add('ready');
    statusText.textContent = 'Proxy Ready';
  } catch (err) {
    console.error('Failed to initialize Ultraviolet:', err);
    statusText.textContent = 'Init Error';
  }
}

// Format query into valid URL
function formatUrl(query) {
  query = query.trim();
  if (!query) return 'https://duckduckgo.com';
  if (/^https?:\/\//i.test(query)) return query;
  if (/^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?(\/.*)?$/i.test(query)) {
    return 'https://' + query;
  }
  return 'https://duckduckgo.com/?q=' + encodeURIComponent(query);
}

// Launch URL via Ultraviolet Proxy
function launchUrl(rawUrl) {
  const targetUrl = formatUrl(rawUrl);

  if (!window.__uv$config) {
    alert('Ultraviolet configuration is missing — please refresh the page.');
    return;
  }

  const encodedUrl = __uv$config.prefix + __uv$config.encodeUrl(targetUrl);

  searchSection.classList.add('hidden');
  browserContainer.classList.remove('hidden');
  browserAddressInput.value = targetUrl;
  showLoader();
  proxyIframe.src = encodedUrl;
}

// Reset UI back to Search Launcher
function goHome() {
  browserContainer.classList.add('hidden');
  searchSection.classList.remove('hidden');
  proxyIframe.src = 'about:blank';
  urlInput.value = '';
  browserAddressInput.value = '';
  hideLoader();
}

// Event Listeners setup
searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const query = urlInput.value;
  if (query) launchUrl(query);
});

browserAddressInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    const newUrl = browserAddressInput.value;
    if (newUrl) launchUrl(newUrl);
  }
});

// Update address bar when iframe navigates
proxyIframe.addEventListener('load', () => {
  hideLoader();
  try {
    const frameLocation = proxyIframe.contentWindow?.location.href;
    if (frameLocation && frameLocation.includes(__uv$config.prefix)) {
      const encodedPart = frameLocation.substring(frameLocation.indexOf(__uv$config.prefix) + __uv$config.prefix.length);
      const decodedUrl = __uv$config.decodeUrl(encodedPart);
      if (decodedUrl) {
        browserAddressInput.value = decodedUrl;
      }
    }
  } catch (e) { }
});

// Quick launch buttons
document.querySelectorAll('.shortcut-card').forEach((card) => {
  card.addEventListener('click', () => {
    const target = card.getAttribute('data-url');
    if (target) launchUrl(target);
  });
});

// Toolbar Actions
btnHome.addEventListener('click', goHome);

btnBack.addEventListener('click', () => {
  try {
    proxyIframe.contentWindow?.history.back();
  } catch (e) { }
  showLoader();
});

btnForward.addEventListener('click', () => {
  try {
    proxyIframe.contentWindow?.history.forward();
  } catch (e) { }
  showLoader();
});

btnReload.addEventListener('click', () => {
  try {
    proxyIframe.contentWindow?.location.reload();
  } catch (e) { }
  showLoader();
});

btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    browserContainer.requestFullscreen().catch((err) => {
      console.warn(`Error attempting to enable fullscreen: ${err.message}`);
    });
  } else {
    document.exitFullscreen();
  }
});

// Start proxy initialization on page load
initProxy();

