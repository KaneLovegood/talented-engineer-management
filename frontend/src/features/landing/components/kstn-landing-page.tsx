'use client';

import '../styles/landing-theme.css';

import { MotionConfig } from 'motion/react';
import { useCallback, useSyncExternalStore } from 'react';

import type {
  LandingActiveCycle,
  LandingSystemInfo,
  LandingThemePreference,
} from '../types/landing.types';
import { BlueprintBackground } from './blueprint-background';
import { BlueprintHero } from './blueprint-hero';
import { CampusEditorialSection } from './campus-editorial-section';
import { LandingFooter } from './landing-footer';
import { LandingNavbar } from './landing-navbar';
import { LatestCyclesBulletin } from './latest-cycles-bulletin';
import { UniversityIntroSection } from './university-intro-section';

interface KstnLandingPageProps {
  activeCycles: LandingActiveCycle[];
  systemInfo: LandingSystemInfo;
}

const THEME_STORAGE_KEY = 'kstn_landing_theme';
const THEME_CHANGE_EVENT = 'kstn_landing_theme_change';

interface ThemeSnapshot {
  preference: LandingThemePreference;
  resolved: 'light' | 'dark';
}

const SERVER_SNAPSHOT: ThemeSnapshot = {
  preference: 'system',
  resolved: 'light',
};

let cachedPreference: LandingThemePreference = 'system';
let cachedResolved: 'light' | 'dark' = 'light';
let cachedSnapshot: ThemeSnapshot = SERVER_SNAPSHOT;

function readClientSnapshot(): ThemeSnapshot {
  if (typeof window === 'undefined') {
    return SERVER_SNAPSHOT;
  }

  let preference: LandingThemePreference = 'system';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      preference = stored;
    }
  } catch {
    // Ignore storage access errors in private browsing
  }

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved: 'light' | 'dark' =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  if (preference !== cachedPreference || resolved !== cachedResolved) {
    cachedPreference = preference;
    cachedResolved = resolved;
    cachedSnapshot = { preference, resolved };
  }

  return cachedSnapshot;
}

function subscribeLandingTheme(onStoreChange: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  mediaQuery.addEventListener('change', onStoreChange);
  window.addEventListener('storage', onStoreChange);
  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange);

  return () => {
    mediaQuery.removeEventListener('change', onStoreChange);
    window.removeEventListener('storage', onStoreChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange);
  };
}

function getServerSnapshot(): ThemeSnapshot {
  return SERVER_SNAPSHOT;
}

export function KstnLandingPage({ activeCycles, systemInfo }: KstnLandingPageProps) {
  const { preference, resolved } = useSyncExternalStore(
    subscribeLandingTheme,
    readClientSnapshot,
    getServerSnapshot,
  );

  const handleToggleTheme = useCallback(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const current = readClientSnapshot().resolved;
    const next: 'light' | 'dark' = current === 'dark' ? 'light' : 'dark';
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  const themeAttr = preference === 'system' ? undefined : preference;

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-lp-theme={themeAttr}
        className="landing-page-root min-h-dvh bg-(--lp-bg) text-(--lp-fg) transition-colors duration-200 selection:bg-(--lp-accent-soft) selection:text-(--lp-accent-soft-fg)"
      >
        <LandingNavbar
          isDark={resolved === 'dark'}
          onToggleTheme={handleToggleTheme}
          systemInfo={systemInfo}
        />
        <BlueprintBackground>
          <main id="main-content">
            <div className="relative isolate">
              <div aria-hidden="true" className="landing-campus-backdrop" />
              <BlueprintHero />
              <LatestCyclesBulletin activeCycles={activeCycles} />
            </div>
            <CampusEditorialSection />
            <UniversityIntroSection />
          </main>
          <LandingFooter systemInfo={systemInfo} />
        </BlueprintBackground>
      </div>
    </MotionConfig>
  );
}
