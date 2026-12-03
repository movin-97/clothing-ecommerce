'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { FRONT_STORE_NAVIGATION_START_EVENT } from '@/lib/navigation-progress';

const NAVIGATION_TIMEOUT_MS = 15_000;

function ProgressBarController() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const barRef = useRef<HTMLDivElement>(null);
  const routeRef = useRef(routeKey);
  const scrollProgressRef = useRef(0);
  const navigationActiveRef = useRef(false);
  const navigationValueRef = useRef<number | null>(null);
  const navigationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [navigationProgress, setNavigationProgress] = useState<number | null>(null);

  const applyProgress = useCallback((progress: number) => {
    if (!barRef.current) return;
    barRef.current.style.width = `${Math.max(0, Math.min(100, progress))}%`;
  }, []);

  const stopNavigationTimers = useCallback(() => {
    if (navigationTimerRef.current) clearInterval(navigationTimerRef.current);
    if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    navigationTimerRef.current = null;
    safetyTimerRef.current = null;
    hideTimerRef.current = null;
  }, []);

  const beginNavigation = useCallback(() => {
    stopNavigationTimers();
    navigationActiveRef.current = true;
    navigationValueRef.current = 8;
    setNavigationProgress(8);
    applyProgress(8);

    navigationTimerRef.current = setInterval(() => {
      const current = navigationValueRef.current;
      if (current === null || current >= 88) return;
      const next = Math.min(88, current + Math.max(1, (90 - current) * 0.12));
      navigationValueRef.current = next;
      setNavigationProgress(next);
      applyProgress(next);
    }, 180);

    safetyTimerRef.current = setTimeout(() => {
      navigationValueRef.current = 100;
      setNavigationProgress(100);
      applyProgress(100);
      if (navigationTimerRef.current) clearInterval(navigationTimerRef.current);
      navigationTimerRef.current = null;
      hideTimerRef.current = setTimeout(() => {
        navigationActiveRef.current = false;
        navigationValueRef.current = null;
        setNavigationProgress(null);
        applyProgress(scrollProgressRef.current);
      }, 250);
    }, NAVIGATION_TIMEOUT_MS);
  }, [applyProgress, stopNavigationTimers]);

  const finishNavigation = useCallback(() => {
    if (!navigationActiveRef.current) return;
    stopNavigationTimers();
    navigationValueRef.current = 100;
    setNavigationProgress(100);
    applyProgress(100);
    hideTimerRef.current = setTimeout(() => {
      navigationActiveRef.current = false;
      navigationValueRef.current = null;
      setNavigationProgress(null);
      applyProgress(scrollProgressRef.current);
    }, 220);
  }, [applyProgress, stopNavigationTimers]);

  useEffect(() => {
    if (routeRef.current === routeKey) return;
    routeRef.current = routeKey;
    finishNavigation();
  }, [finishNavigation, routeKey]);

  useEffect(() => {
    const onNavigationStart = () => beginNavigation();
    const onPopState = () => beginNavigation();

    const onDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return;

      const destination = new URL(anchor.href, window.location.href);
      const current = new URL(window.location.href);
      if (destination.origin !== current.origin) return;
      if (destination.pathname === current.pathname && destination.search === current.search) return;
      beginNavigation();
    };

    window.addEventListener(FRONT_STORE_NAVIGATION_START_EVENT, onNavigationStart);
    window.addEventListener('popstate', onPopState);
    document.addEventListener('click', onDocumentClick, true);

    return () => {
      window.removeEventListener(FRONT_STORE_NAVIGATION_START_EVENT, onNavigationStart);
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('click', onDocumentClick, true);
      stopNavigationTimers();
    };
  }, [beginNavigation, stopNavigationTimers]);

  useEffect(() => {
    let frameId = 0;
    const updateScrollProgress = () => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        const scrollingElement = document.scrollingElement;
        const scrollTop = scrollingElement?.scrollTop ?? window.scrollY;
        const scrollHeight = scrollingElement?.scrollHeight ?? document.documentElement.scrollHeight;
        const viewportHeight = window.innerHeight;
        const scrollableHeight = scrollHeight - viewportHeight;
        const progress = scrollableHeight <= 0 ? 0 : (scrollTop / scrollableHeight) * 100;
        scrollProgressRef.current = Math.max(0, Math.min(100, progress));
        if (!navigationActiveRef.current) applyProgress(scrollProgressRef.current);
      });
    };

    const resizeObserver = new ResizeObserver(updateScrollProgress);
    resizeObserver.observe(document.documentElement);
    window.addEventListener('scroll', updateScrollProgress, { passive: true });
    window.addEventListener('resize', updateScrollProgress, { passive: true });
    updateScrollProgress();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', updateScrollProgress);
      window.removeEventListener('resize', updateScrollProgress);
    };
  }, [applyProgress]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[110] h-[2px] overflow-hidden bg-transparent"
      data-navigation-active={navigationProgress !== null}
      data-testid="front-store-progress-track"
    >
      <div
        ref={barRef}
        className={`h-full bg-[#9E8975] shadow-[0_0_5px_rgba(158,137,117,0.5)] motion-reduce:transition-none ${navigationProgress === null ? 'transition-none' : 'transition-[width] duration-200 ease-out'}`}
        data-testid="front-store-progress-bar"
      />
    </div>
  );
}

export function GlobalProgressBar() {
  return (
    <Suspense fallback={null}>
      <ProgressBarController />
    </Suspense>
  );
}
