import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Breadcrumb, Button } from '@/components/shared';
import { Sparkles, ArrowRight, HeartHandshake, Compass, Feather } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Our Story & Heritage',
  description:
    'Discover Elavin Fashion Hub: An independent women’s luxury fashion house uniting ancestral Indian handloom traditions with refined contemporary silhouettes.',
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Our Story & Heritage' },
          ]}
          className="mb-8"
        />

        {/* Hero Editorial Statement */}
        <header className="mb-16 text-center max-w-3xl mx-auto space-y-4">
          <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
            The Elavin Manifesto
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal tracking-tight text-[#141413] leading-tight">
            An Ode to Tactile Stillness &amp; Artisan Heritage
          </h1>
          <p className="text-xs sm:text-base text-[#55534E] leading-relaxed pt-2">
            Elavin Fashion Hub was founded with a singular conviction: that true luxury resides in patience, uncompromised natural fibers, and the living hands of master weavers.
          </p>
        </header>

        {/* Hero Editorial Image */}
        <div className="relative aspect-[21/9] w-full overflow-hidden border border-[#E8E5DF] mb-16 bg-[#141413]">
          <Image
            src="https://images.unsplash.com/photo-1558769132-cb1aea458c5e?q=80&w=1600&auto=format&fit=crop"
            alt="Elavin Fashion Hub Master Weaver Craftsmanship"
            fill
            sizes="100vw"
            priority
            className="object-cover object-center opacity-90"
          />
        </div>

        {/* Pillar 1: Handloom & Architectural Silhouette */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-16 items-center border-b border-[#E8E5DF] pb-16 mb-16">
          <div className="md:col-span-6 space-y-4">
            <span className="text-[10px] font-medium tracking-[0.2em] uppercase text-[#9E8975] flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5" />
              <span>Ancestral Modernism</span>
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#141413]">
              The Convergence of Two Worlds
            </h2>
            <p className="text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
              We bridge centuries-old Indian weaving cultures with the disciplined minimalism of European tailoring. Our silks do not shout; they drape with natural authority. From airy gossamer Chanderi organza woven along the banks of the Betwa river to tailored mulberry silk suiting, every silhouette is engineered for timeless permanence.
            </p>
          </div>
          <div className="md:col-span-6 relative aspect-[4/5] border border-[#E8E5DF] overflow-hidden bg-[#F4F1EA]">
            <Image
              src="https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1000&auto=format&fit=crop"
              alt="Handwoven Silk Textile Detail"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>

        {/* Pillar 2: Master Artisan Clusters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-16 items-center border-b border-[#E8E5DF] pb-16 mb-16">
          <div className="md:col-span-6 md:order-2 space-y-4">
            <span className="text-[10px] font-medium tracking-[0.2em] uppercase text-[#9E8975] flex items-center gap-1.5">
              <HeartHandshake className="h-3.5 w-3.5" />
              <span>Artisan Dignity & Fair Exchange</span>
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#141413]">
              Preserving Living Lineages
            </h2>
            <p className="text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
              We bypass intermediaries to partner directly with multi-generational weaver families across Madhya Pradesh, Varanasi, and Bengal. Every yard of fabric provides above-market fair-wage livelihood, pension security, and clean studio infrastructure to our craftsmen. When you wear an Elavin Fashion Hub piece, you preserve an irreplaceable textile lineage.
            </p>
          </div>
          <div className="md:col-span-6 md:order-1 relative aspect-[4/5] border border-[#E8E5DF] overflow-hidden bg-[#F4F1EA]">
            <Image
              src="https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1000&auto=format&fit=crop"
              alt="Artisan Craftsmanship"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>

        {/* Three Tenets */}
        <section className="mb-16 space-y-8">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <span className="text-[10px] font-medium tracking-[0.2em] uppercase text-[#9E8975]">
              Guiding Tenets
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#141413]">
              The Core Disciplines of Elavin Fashion Hub
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 bg-white border border-[#E8E5DF] space-y-3">
              <span className="font-serif text-2xl text-[#9E8975]">01</span>
              <h3 className="font-serif text-lg text-[#141413]">Zero Synthetic Compromise</h3>
              <p className="text-xs text-[#706E6B] font-light leading-relaxed">
                We renounce polyester, acrylics, and petroleum fibers. Only mulberry silk, certified French linen, organic Giza cotton, and pure fine merino wool enter our cutting room.
              </p>
            </div>

            <div className="p-6 bg-white border border-[#E8E5DF] space-y-3">
              <span className="font-serif text-2xl text-[#9E8975]">02</span>
              <h3 className="font-serif text-lg text-[#141413]">Micro-Capsule Production</h3>
              <p className="text-xs text-[#706E6B] font-light leading-relaxed">
                We craft in restricted quantities of 25 to 50 pieces per silhouette to eliminate unsold inventory waste and ensure meticulous single-needle French seam finishes.
              </p>
            </div>

            <div className="p-6 bg-white border border-[#E8E5DF] space-y-3">
              <span className="font-serif text-2xl text-[#9E8975]">03</span>
              <h3 className="font-serif text-lg text-[#141413]">Generational Permanence</h3>
              <p className="text-xs text-[#706E6B] font-light leading-relaxed">
                Garments designed to transcend fleeting micro-trends. Generous 2-inch internal seam allowances enable lifetime tailoring adjustments across changing bodies.
              </p>
            </div>
          </div>
        </section>

        {/* Explore Collection CTA */}
        <div className="p-8 sm:p-12 bg-[#F4F1EA] border border-[#E8E5DF] text-center space-y-4">
          <h2 className="font-serif text-2xl sm:text-3xl text-[#141413]">
            Experience the Autumn / Winter 2026 Edit
          </h2>
          <p className="text-xs sm:text-sm text-[#706E6B] font-light max-w-lg mx-auto leading-relaxed">
            Discover our latest capsule of fluid silk gowns, tailored separates, and handwoven Chanderi ensembles.
          </p>
          <div className="pt-2">
            <Link href="/products">
              <Button variant="primary" size="lg">
                <span>View Full Catalog</span>
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
