import type { CapacitorConfig } from '@capacitor/cli';

const DEFAULT_SERVER_URL = 'https://kstn.fit.iuh.edu.vn';
const MOBILE_START_PATH = '/login';
const MOBILE_USER_AGENT_TOKEN = 'KSTNMobile/1.0';

const rawServerUrl = (process.env.CAP_SERVER_URL || DEFAULT_SERVER_URL).trim().replace(/\/$/, '');
const parsedServerUrl = new URL(rawServerUrl);
const serverOrigin = parsedServerUrl.origin;
const customStartPath = parsedServerUrl.pathname.replace(/\/$/, '');
const appStartPath =
  customStartPath && customStartPath !== '/' ? customStartPath : MOBILE_START_PATH;

const isHttpLocal = parsedServerUrl.protocol === 'http:';
const allowCleartext = isHttpLocal && process.env.CAP_ALLOW_CLEARTEXT === 'true';

if (isHttpLocal && !allowCleartext) {
  throw new Error(
    'Insecure HTTP CAP_SERVER_URL is blocked by default. Set CAP_ALLOW_CLEARTEXT=true only for local development.',
  );
}

const config: CapacitorConfig = {
  appId: 'vn.edu.iuh.fit.kstn',
  appName: 'KSTN IUH',
  webDir: 'www',
  appendUserAgent: MOBILE_USER_AGENT_TOKEN,
  backgroundColor: '#0f172a',
  server: {
    url: serverOrigin,
    appStartPath,
    cleartext: allowCleartext,
    androidScheme: 'https',
    iosScheme: 'capacitor',
    allowNavigation: Array.from(new Set(['kstn.fit.iuh.edu.vn', parsedServerUrl.hostname])),
    errorPath: 'offline.html',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    adjustMarginsForEdgeToEdge: 'auto',
  },
  ios: {
    contentInset: 'automatic',
    allowsLinkPreview: false,
    limitsNavigationsToAppBoundDomains: false,
    preferredContentMode: 'mobile',
    scrollEnabled: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#183A99',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: false,
      splashImmersive: false,
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'LIGHT',
      backgroundColor: '#ffffff',
    },
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
  },
};

export default config;
