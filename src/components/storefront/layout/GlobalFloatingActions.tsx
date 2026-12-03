'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowUp } from 'lucide-react';
import { toast } from '@/components/shared';
import { useBusinessSettings } from '@/features/store-settings';
import { extractWhatsappDigits, isValidWhatsappNumber } from '@/lib/utils/whatsapp';

interface ProductShareContext {
  pathname: string;
  name: string;
  url: string;
}

function WhatsAppMark() {
  return (
    <svg viewBox="0 0 32 32" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M16 3.2A12.7 12.7 0 0 0 5.08 22.36L3.3 28.8l6.59-1.73A12.7 12.7 0 1 0 16 3.2Zm0 23.18c-1.9 0-3.76-.51-5.39-1.48l-.39-.23-3.91 1.03 1.04-3.81-.25-.4A10.46 10.46 0 1 1 16 26.38Zm5.74-7.84c-.31-.16-1.84-.91-2.13-1.02-.29-.1-.5-.16-.72.16-.21.32-.82 1.02-1.01 1.23-.18.21-.37.24-.68.08-.32-.16-1.34-.49-2.55-1.57-.94-.84-1.58-1.87-1.77-2.19-.18-.32-.02-.49.14-.65.14-.14.32-.37.47-.55.16-.19.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.72-1.72-.98-2.35-.26-.62-.52-.53-.72-.54h-.61c-.21 0-.56.08-.85.4-.29.32-1.11 1.08-1.11 2.64s1.14 3.06 1.3 3.27c.16.21 2.24 3.42 5.43 4.8.76.33 1.35.53 1.82.68.76.24 1.45.21 2 .13.61-.09 1.84-.75 2.1-1.48.26-.73.26-1.35.18-1.48-.08-.13-.29-.21-.61-.37Z" />
    </svg>
  );
}

function BackToTopButton({ visible }: { visible: boolean }) {
  const handleClick = () => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={`flex h-11 w-11 items-center justify-center rounded-full border border-[#E8E5DF] bg-[#FBFBF9] text-[#141413] shadow-md transition-all duration-200 hover:bg-[#F4F1EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 motion-reduce:transition-none ${visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'}`}
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

export function GlobalFloatingActions() {
  const pathname = usePathname();
  const { supportPhone, whatsappSupportNumber } = useBusinessSettings();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [productContext, setProductContext] = useState<ProductShareContext | null>(null);
  const isProductPage = pathname.startsWith('/products/');
  const currentProductContext =
    productContext?.pathname === pathname ? productContext : null;
  const whatsappDigits = extractWhatsappDigits(supportPhone);
  const configuredWhatsappDigits = extractWhatsappDigits(whatsappSupportNumber);
  const isWhatsappAvailable = isValidWhatsappNumber(supportPhone);
  const whatsappNumberMismatch = configuredWhatsappDigits !== whatsappDigits;

  useEffect(() => {
    if (!isProductPage) {
      return;
    }

    const frameId = requestAnimationFrame(() => {
      const rawTitle = document
        .querySelector<HTMLMetaElement>('meta[property="og:title"]')
        ?.content.trim();
      const name = rawTitle?.replace(/\s*\|\s*Elavin Fashion Hub$/, '') ||
        decodeURIComponent(pathname.split('/').filter(Boolean).at(-1) || 'this product')
          .replace(/[-_]+/g, ' ');
      const url =
        document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ||
        new URL(pathname, window.location.origin).toString();

      setProductContext({ pathname, name, url });
    });

    return () => cancelAnimationFrame(frameId);
  }, [isProductPage, pathname]);

  const whatsappMessage = currentProductContext
    ? `Hello Elavin Fashion Hub! I am interested in this product: ${currentProductContext.name}. Could you please share more details?\n\nProduct: ${currentProductContext.url}`
    : 'Hello Elavin Fashion Hub! I would like to know more about your products.';
  const whatsappHref = isWhatsappAvailable
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(whatsappMessage)}`
    : null;

  useEffect(() => {
    let frameId = 0;
    let previousVisible = false;
    const checkScroll = () => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        const visible = window.scrollY > 300;
        if (visible !== previousVisible) {
          previousVisible = visible;
          setShowBackToTop(visible);
        }
      });
    };

    window.addEventListener('scroll', checkScroll, { passive: true });
    checkScroll();
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', checkScroll);
    };
  }, []);

  return (
    <div
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-[35] flex flex-col items-center gap-3 sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom))] sm:right-6"
      data-whatsapp-number-mismatch={whatsappNumberMismatch}
    >
      <BackToTopButton visible={showBackToTop} />
      {whatsappHref && (!isProductPage || currentProductContext) ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with us on WhatsApp"
          title="Chat with us on WhatsApp"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-md transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          <WhatsAppMark />
        </a>
      ) : (
        <button
          type="button"
          onClick={() =>
            toast.error('WhatsApp chat is unavailable', {
              description: isProductPage && !currentProductContext
                ? 'Product details are still loading. Please try again shortly.'
                : 'The published Contact number is not configured as a valid WhatsApp number.',
            })
          }
          aria-label="WhatsApp chat unavailable"
          title="WhatsApp chat unavailable"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-md transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          <WhatsAppMark />
        </button>
      )}
    </div>
  );
}
