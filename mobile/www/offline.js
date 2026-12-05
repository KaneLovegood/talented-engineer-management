(function bootstrapOfflineShell() {
  const TARGET_ORIGIN = (
    document.body?.dataset?.serverUrl || 'https://kstn.fit.iuh.edu.vn'
  ).replace(/\/$/, '');
  const TARGET_ENTRY_URL = `${TARGET_ORIGIN}/login`;
  const PROBE_URL = `${TARGET_ORIGIN}/favicon.ico`;
  const PROBE_TIMEOUT_MS = 5000;
  const RETRY_INTERVAL_MS = 8000;

  const statusTextEl = document.getElementById('status-text');
  const spinnerEl = document.getElementById('status-spinner');
  const retryButton = document.getElementById('retry-btn');

  let isChecking = false;

  function setUiState(message, busy) {
    if (statusTextEl) {
      statusTextEl.textContent = message;
    }
    if (spinnerEl) {
      spinnerEl.hidden = !busy;
    }
    if (retryButton) {
      retryButton.disabled = busy;
      retryButton.textContent = busy ? 'Đang kết nối...' : 'Thử kết nối lại';
    }
  }

  async function probeAndReconnect() {
    if (isChecking) {
      return;
    }
    isChecking = true;
    setUiState('Đang kiểm tra kết nối tới máy chủ IUH...', true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

    try {
      await fetch(`${PROBE_URL}?_=${Date.now()}`, {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store',
        signal: controller.signal,
      });
      setUiState('Đã có kết nối. Đang chuyển vào hệ thống...', true);
      window.location.replace(TARGET_ENTRY_URL);
    } catch {
      setUiState('Chưa thể kết nối máy chủ. Kiểm tra Wi-Fi hoặc 4G/5G.', false);
    } finally {
      window.clearTimeout(timeoutId);
      isChecking = false;
    }
  }

  if (retryButton) {
    retryButton.addEventListener('click', () => {
      void probeAndReconnect();
    });
  }

  window.addEventListener('online', () => {
    void probeAndReconnect();
  });

  const networkPlugin = window.Capacitor?.Plugins?.Network;
  if (networkPlugin && typeof networkPlugin.addListener === 'function') {
    networkPlugin.addListener('networkStatusChange', (status) => {
      if (status && status.connected) {
        void probeAndReconnect();
      }
    });
  }

  window.setInterval(() => {
    if (navigator.onLine) {
      void probeAndReconnect();
    }
  }, RETRY_INTERVAL_MS);

  window.requestAnimationFrame(() => {
    const splash = window.Capacitor?.Plugins?.SplashScreen;
    if (splash && typeof splash.hide === 'function') {
      void Promise.resolve(splash.hide({ fadeOutDuration: 150 })).catch(() => undefined);
    }
  });

  if (document.body?.dataset?.autoProbe === 'true') {
    void probeAndReconnect();
  }
})();
