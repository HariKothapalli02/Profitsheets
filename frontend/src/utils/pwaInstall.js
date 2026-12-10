let deferredPrompt = null;
let isInstalled = false;
const listeners = new Set();

function checkStandalone() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator?.standalone === true
  );
}

function checkIos() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent || '');
}

function notify() {
  const state = getPwaState();
  listeners.forEach((cb) => {
    try {
      cb(state);
    } catch (_) {}
  });
}

export function getPwaState() {
  return {
    canInstall: Boolean(deferredPrompt),
    isInstalled: isInstalled || checkStandalone(),
    isIos: checkIos()
  };
}

export function subscribePwaState(cb) {
  listeners.add(cb);
  cb(getPwaState());
  return () => listeners.delete(cb);
}

export async function triggerPwaInstall() {
  if (checkStandalone() || isInstalled) {
    return { outcome: 'already_installed' };
  }

  if (deferredPrompt) {
    try {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        isInstalled = true;
      }
      deferredPrompt = null;
      notify();
      return { outcome: choice?.outcome || 'dismissed' };
    } catch (_) {
      return { outcome: 'manual_instructions' };
    }
  }

  if (checkIos()) {
    return { outcome: 'ios_instructions' };
  }
  return { outcome: 'manual_instructions' };
}

let initialized = false;
export function initPwaInstall() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  isInstalled = checkStandalone();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    isInstalled = true;
    notify();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const reg of registrations) {
        const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
        if (scriptUrl && !scriptUrl.endsWith('/sw.js')) {
          reg.unregister().catch(() => {});
        }
      }
    }).catch(() => {});

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

