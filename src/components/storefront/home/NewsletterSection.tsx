'use client';

import { useState } from 'react';
import { Check, ArrowRight } from 'lucide-react';

export function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }
    setErrorMessage('');
    setIsSubmitted(true);
  };

  return (
    <section className="bg-[#F4F1EA] py-12 sm:py-16 lg:py-20 border-b border-[#E8E5DF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-[10px] sm:text-xs font-medium tracking-[0.22em] text-[#706E6B] uppercase">
            Private Circle
          </span>
          <h2 className="mt-1 sm:mt-2 font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413]">
            Join the Elavin Fashion Circle
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#55534E] leading-relaxed">
            Receive invitations to seasonal women&apos;s capsule debuts, curated collection previews, and styling notes.
          </p>

          <div className="mt-6 sm:mt-8">
            {isSubmitted ? (
              <div className="inline-flex items-center gap-2 rounded-none border border-[#141413] bg-[#FBFBF9] px-5 py-3.5 text-xs font-medium tracking-wider text-[#141413] uppercase shadow-xs animate-in fade-in duration-200">
                <Check className="h-4 w-4 text-emerald-700" />
                <span>You have been welcomed to the Elavin Fashion Circle.</span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mx-auto max-w-md">
                <div className="flex flex-col gap-2 sm:flex-row sm:gap-0">
                  <label htmlFor="newsletter-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="newsletter-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email address"
                    required
                    className="w-full border border-[#E8E5DF] bg-[#FBFBF9] px-4 py-2.5 sm:py-3 text-xs text-[#141413] placeholder-[#706E6B]/60 focus:border-[#141413] focus:outline-hidden transition"
                  />
                  <button
                    type="submit"
                    className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#141413] px-6 py-2.5 sm:py-3 text-xs font-medium tracking-[0.18em] text-[#FBFBF9] uppercase hover:bg-[#9E8975] transition"
                  >
                    <span>Subscribe</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                {errorMessage && (
                  <p className="mt-2 text-left text-xs text-rose-600">{errorMessage}</p>
                )}
                <p className="mt-2.5 text-[10px] sm:text-[11px] text-[#706E6B] font-light">
                  By joining, you agree to our Terms and have read our Privacy Policy (DPDP Act). You can withdraw your consent at any time.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
