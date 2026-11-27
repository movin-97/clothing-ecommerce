'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ToastItem, ToastType } from './useToast';

export interface ToastProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

const icons: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 text-[#047857] stroke-[1.75]" />,
  error: <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 text-[#991B1B] stroke-[1.75]" />,
  warning: <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-[#B45309] stroke-[1.75]" />,
  info: <Info className="h-4 w-4 sm:h-5 sm:w-5 text-[#9E8975] stroke-[1.75]" />,
};

const typeClasses: Record<ToastType, string> = {
  success: 'bg-[#FFFFFF] border-[#A7F3D0] text-[#141413]',
  error: 'bg-[#FFFFFF] border-[#FECACA] text-[#141413]',
  warning: 'bg-[#FFFFFF] border-[#FDE68A] text-[#141413]',
  info: 'bg-[#FFFFFF] border-[#E8E5DF] text-[#141413]',
};

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const [isPaused, setIsPaused] = useState(false);
  const remainingTimeRef = useRef(toast.duration ?? 4500);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (toast.duration === 0) return;

    if (!isPaused) {
      startTimeRef.current = Date.now();
      timerRef.current = setTimeout(() => {
        onDismiss(toast.id);
      }, remainingTimeRef.current);
    } else {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        const elapsed = Date.now() - startTimeRef.current;
        remainingTimeRef.current = Math.max(remainingTimeRef.current - elapsed, 1000);
      }
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isPaused, onDismiss, toast.duration, toast.id]);

  const isAlert = toast.type === 'error' || toast.type === 'warning';

  return (
    <div
      role={isAlert ? 'alert' : 'status'}
      aria-live={isAlert ? 'assertive' : 'polite'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={cn(
        'group relative flex w-full max-w-sm sm:max-w-md items-start gap-3 p-3.5 sm:p-4 border shadow-md transition-all duration-300',
        'animate-in fade-in-0 slide-in-from-top-3 duration-200',
        typeClasses[toast.type]
      )}
    >
      <div className="shrink-0 pt-0.5" aria-hidden="true">
        {icons[toast.type]}
      </div>

      <div className="flex-1 min-w-0">
        <h5 className="text-xs sm:text-sm font-medium tracking-tight text-[#141413] leading-snug">
          {toast.title}
        </h5>
        {toast.description && (
          <p className="mt-1 text-[11px] sm:text-xs font-light text-[#706E6B] leading-relaxed">
            {toast.description}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="shrink-0 p-1 text-[#706E6B] hover:text-[#141413] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#141413]"
      >
        <X className="h-3.5 w-3.5 stroke-[1.5]" />
      </button>
    </div>
  );
};
