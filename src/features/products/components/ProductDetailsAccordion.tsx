'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { CatalogProduct } from '../types';

interface ProductDetailsAccordionProps {
  product: CatalogProduct;
}

interface AccordionItem {
  id: string;
  title: string;
  content: React.ReactNode;
}

export function ProductDetailsAccordion({ product }: ProductDetailsAccordionProps) {
  const [openId, setOpenId] = useState<string | null>('fabric');
    const [isDescExpanded, setIsDescExpanded] = useState(false);

  const toggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  const items: AccordionItem[] = [
    {
      id: 'fabric',
      title: 'Fabric & Craftsmanship',
      content: (
        <div className="space-y-2 text-xs font-light text-[#706E6B] leading-relaxed">
          {product.details.fabric && (
            <p>
              <strong className="font-medium text-[#141413]">Composition: </strong>
              {product.details.fabric}
            </p>
          )}
          {product.details.weave && (
            <p>
              <strong className="font-medium text-[#141413]">Weave: </strong>
              {product.details.weave}
            </p>
          )}
          {product.details.lining && (
            <p>
              <strong className="font-medium text-[#141413]">Lining: </strong>
              {product.details.lining}
            </p>
          )}
          {product.details.origin && (
            <p>
              <strong className="font-medium text-[#141413]">Provenance: </strong>
              {product.details.origin}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'fit',
      title: 'Sizing & Tailored Fit',
      content: (
        <div className="space-y-2 text-xs font-light text-[#706E6B] leading-relaxed">
          {product.details.fit && (
            <p>
              <strong className="font-medium text-[#141413]">Cut: </strong>
              {product.details.fit}
            </p>
          )}
          {product.details.modelWearing && (
            <p>
              <strong className="font-medium text-[#141413]">Model Reference: </strong>
              {product.details.modelWearing}
            </p>
          )}
          <p>
            If you oscillate between two sizes, we recommend sizing up for structured pieces or consulting our size guide.
          </p>
        </div>
      ),
    },
    {
      id: 'care',
      title: 'Garment Care & Preservation',
      content: (
        <div className="space-y-2 text-xs font-light text-[#706E6B] leading-relaxed">
          <p>
            <strong className="font-medium text-[#141413]">Care Instruction: </strong>
            {product.details.care || 'Specialist dry clean only. Steam on reverse.'}
          </p>
          <p>
            Store in a breathable cotton garment bag away from direct sunlight to preserve delicate silk and vegetable-dyed fibers.
          </p>
        </div>
      ),
    },
    {
      id: 'shipping',
      title: 'Complimentary Shipping & Delivery',
      content: (
        <div className="space-y-2 text-xs font-light text-[#706E6B] leading-relaxed">
          <p>
            Complimentary express delivery across India on all orders. Each garment is steamed, hand-packed in our signature archival box, and dispatched within 24–48 hours.
          </p>
          <p>
            Estimated metro transit time: 2–3 business days. Non-metro regions: 3–5 business days. Real-time courier tracking provided upon dispatch.
          </p>
        </div>
      ),
    },
    {
      id: 'returns',
      title: 'Defect Returns & Size Exchanges',
      content: (
        <div className="space-y-2 text-xs font-light text-[#706E6B] leading-relaxed">
          <p>
            Ordinary change-of-mind returns are not accepted. Size exchanges are available on delivered garments subject to replacement stock availability.
          </p>
          <p>
            Defect-related returns are accepted only for products received in defective or damaged condition with a complete, unedited unboxing video shared on our official WhatsApp support number.
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="divide-y divide-[#E8E5DF] border-y border-[#E8E5DF]">
      <div className="py-3">
        {/* Compact Description with Read More */}
          {product.description && (
            <div>
              <p
                className={`text-xs sm:text-sm font-light text-[#55534E] leading-relaxed `}
              >
                {product.description}
              </p>
              
            </div>
          )}</div>
      
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id} className="py-3">
            <button
              type="button"
              onClick={() => toggle(item.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between text-left transition-colors hover:text-[#9E8975]"
            >
              <span className="text-xs font-medium tracking-[0.12em] uppercase text-[#141413]">
                {item.title}
              </span>
              <ChevronDown
                className={`h-4 w-4 stroke-[1.5] text-[#706E6B] transition-transform duration-200 ${
                  isOpen ? 'rotate-180 text-[#141413]' : ''
                }`}
              />
            </button>
            {isOpen && (
              <div className="pt-3 pb-1 animate-in fade-in duration-200">
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
