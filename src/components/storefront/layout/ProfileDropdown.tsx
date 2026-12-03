'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, User } from 'lucide-react';
import { toast } from '@/components/shared';
import { useAuth } from '@/features/authentication';
import { navigateWithProgress } from '@/lib/navigation-progress';

interface ProfileDropdownProps {
  compact?: boolean;
}

export function ProfileDropdown({ compact = false }: ProfileDropdownProps) {
  const router = useRouter();
  const { user, logout, isLoading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstItemRef = useRef<HTMLAnchorElement>(null);
  const focusLastOnOpenRef = useRef(false);
  const menuId = useId();

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        closeMenu();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    if (focusLastOnOpenRef.current) {
      const menuItems = rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
      menuItems?.item(menuItems.length - 1)?.focus();
      focusLastOnOpenRef.current = false;
    } else {
      firstItemRef.current?.focus();
    }

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closeMenu]);

  const moveMenuFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []
    );
    if (!items.length) return;

    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown') {
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
    }
    if (event.key === 'ArrowUp') {
      nextIndex = currentIndex < 0 ? items.length - 1 : (currentIndex - 1 + items.length) % items.length;
    }
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = items.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      items[nextIndex]?.focus();
    }
  };

  const handleLogout = async () => {
    closeMenu();
    setIsLoggingOut(true);
    try {
      await logout();
      toast.info('Signed Out', { description: 'You have safely ended your client session.' });
      navigateWithProgress(() => router.push('/login'));
    } catch {
      toast.error('Sign Out Failed', {
        description: 'Unable to complete sign out. Please try again.',
      });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const linkClassName = 'flex min-h-11 items-center gap-2.5 px-3.5 text-xs text-[#141413] hover:bg-[#F4F1EA] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#141413]';

  return (
    <div
      ref={rootRef}
      className="relative flex shrink-0 items-center"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          closeMenu();
        }
      }}
      onKeyDown={moveMenuFocus}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={isLoading ? 'Loading profile' : user ? 'Open profile menu' : 'Open sign in menu'}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        disabled={isLoading}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            focusLastOnOpenRef.current = event.key === 'ArrowUp';
            setIsOpen(true);
          }
        }}
        className="flex h-11 w-11 items-center justify-center text-[#141413] transition hover:text-[#9E8975] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBFBF9]"
      >
        <User aria-hidden="true" className={compact ? 'h-[21px] w-[21px] stroke-[1.6]' : 'h-[18px] w-[18px] stroke-[1.5]'} />
      </button>

      {isOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label={user ? 'Profile options' : 'Authentication options'}
          className="absolute right-0 top-full z-[60] mt-2 w-48 max-w-[calc(100vw-1rem)] overflow-hidden border border-[#E8E5DF] bg-[#FBFBF9] py-1 shadow-lg"
        >
          {user ? (
            <>
              <Link
                ref={firstItemRef}
                href="/account"
                role="menuitem"
                onClick={() => closeMenu()}
                className={linkClassName}
              >
                <User aria-hidden="true" className="h-4 w-4 stroke-[1.5]" />
                <span>Profile</span>
              </Link>
              <button
                type="button"
                role="menuitem"
                disabled={isLoggingOut}
                onClick={() => void handleLogout()}
                className={`${linkClassName} w-full disabled:cursor-wait disabled:opacity-60`}
              >
                <LogOut aria-hidden="true" className="h-4 w-4 stroke-[1.5]" />
                <span>{isLoggingOut ? 'Logging out…' : 'Logout'}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                ref={firstItemRef}
                href="/login"
                role="menuitem"
                onClick={() => closeMenu()}
                className={linkClassName}
              >
                Sign In
              </Link>
              <Link
                href="/register"
                role="menuitem"
                onClick={() => closeMenu()}
                className={linkClassName}
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
