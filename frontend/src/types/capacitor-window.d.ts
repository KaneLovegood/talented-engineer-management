export interface CapacitorPluginListenerHandle {
  remove: () => Promise<void> | void;
}

export interface CapacitorAppPlugin {
  addListener?: (
    eventName: 'backButton',
    listenerFunc: (event: { canGoBack: boolean }) => void,
  ) => Promise<CapacitorPluginListenerHandle> | CapacitorPluginListenerHandle;
  minimizeApp?: () => Promise<void>;
}

export interface CapacitorStatusBarPlugin {
  setOverlaysWebView?: (options: { overlay: boolean }) => Promise<void>;
  setStyle?: (options: { style: 'DARK' | 'LIGHT' | 'DEFAULT' }) => Promise<void>;
  setBackgroundColor?: (options: { color: string }) => Promise<void>;
}

export interface CapacitorSplashScreenPlugin {
  hide?: (options?: { fadeOutDuration?: number }) => Promise<void>;
}

export interface CapacitorBrowserPlugin {
  open?: (options: { url: string }) => Promise<void>;
}

export interface CapacitorKeyboardPlugin {
  setScroll?: (options: { isDisabled: boolean }) => Promise<void>;
}

export interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    App?: CapacitorAppPlugin;
    StatusBar?: CapacitorStatusBarPlugin;
    SplashScreen?: CapacitorSplashScreenPlugin;
    Browser?: CapacitorBrowserPlugin;
    Keyboard?: CapacitorKeyboardPlugin;
  };
}

declare global {
  interface Window {
    Capacitor?: CapacitorGlobal;
  }
}
