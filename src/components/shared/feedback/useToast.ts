'use client';

import { useState, useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

export type ToastOptions = {
  description?: string;
  duration?: number;
};

type ToastListener = (toasts: ToastItem[]) => void;

let toastsMemory: ToastItem[] = [];
let lastToastSignature = '';
let lastToastTimestamp = 0;
const listeners = new Set<ToastListener>();

function notify() {
  listeners.forEach((listener) => listener([...toastsMemory]));
}

export const toast = {
  show(type: ToastType, title: string, options?: ToastOptions): string {
    const signature = `${type}:${title}:${options?.description || ''}`;
    const now = Date.now();

    // Deduplicate: If identical toast was dispatched within 800ms, ignore duplicate
    if (signature === lastToastSignature && now - lastToastTimestamp < 800) {
      return toastsMemory[0]?.id || '';
    }

    // Also check if an identical toast is currently active in the visible stack
    const activeDuplicate = toastsMemory.find(
      (t) => t.type === type && t.title === title && t.description === options?.description
    );
    if (activeDuplicate) {
      return activeDuplicate.id;
    }

    lastToastSignature = signature;
    lastToastTimestamp = now;

    const id = Math.random().toString(36).substring(2, 9);
    const newToast: ToastItem = {
      id,
      type,
      title,
      description: options?.description,
      duration: options?.duration ?? 4500,
    };

    // Keep up to 4 active toasts
    toastsMemory = [newToast, ...toastsMemory].slice(0, 4);
    notify();
    return id;
  },

  success(title: string, options?: ToastOptions): string {
    return toast.show('success', title, options);
  },

  error(title: string, options?: ToastOptions): string {
    return toast.show('error', title, options);
  },

  warning(title: string, options?: ToastOptions): string {
    return toast.show('warning', title, options);
  },

  info(title: string, options?: ToastOptions): string {
    return toast.show('info', title, options);
  },

  dismiss(id: string) {
    toastsMemory = toastsMemory.filter((t) => t.id !== id);
    notify();
  },

  clear() {
    toastsMemory = [];
    notify();
  },
};

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>(toastsMemory);

  useEffect(() => {
    listeners.add(setToasts);
    return () => {
      listeners.delete(setToasts);
    };
  }, []);

  return {
    toasts,
    toast,
    dismiss: toast.dismiss,
    clear: toast.clear,
  };
}
