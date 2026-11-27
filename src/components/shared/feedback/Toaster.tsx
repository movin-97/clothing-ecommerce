'use client';

import React from 'react';
import { useToast } from './useToast';
import { Toast } from './Toast';

export interface ToasterProps {
  position?: 'top-right' | 'top-center' | 'bottom-right' | 'bottom-left' | 'top-left';
}

export const Toaster: React.FC<ToasterProps> = ({
  position = 'top-right',
}) => {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  const positionClasses: Record<string, string> = {
    'top-right': 'top-16 inset-x-4 max-w-sm mx-auto sm:max-w-md sm:inset-x-auto sm:top-20 sm:right-6',
    'top-center': 'top-16 inset-x-4 max-w-sm mx-auto sm:max-w-md sm:left-1/2 sm:-translate-x-1/2 sm:top-20',
    'top-left': 'top-16 inset-x-4 max-w-sm mx-auto sm:max-w-md sm:inset-x-auto sm:top-20 sm:left-6',
    'bottom-right': 'bottom-4 right-4 sm:bottom-6 sm:right-6 max-w-sm sm:max-w-md',
    'bottom-left': 'bottom-4 left-4 sm:bottom-6 sm:left-6 max-w-sm sm:max-w-md',
  };

  return (
    <aside
      aria-label="Notifications"
      className={`fixed z-50 pointer-events-none flex flex-col gap-2.5 w-auto ${positionClasses[position] || positionClasses['top-right']}`}
    >
      {toasts.map((item) => (
        <div key={item.id} className="pointer-events-auto">
          <Toast toast={item} onDismiss={dismiss} />
        </div>
      ))}
    </aside>
  );
};
