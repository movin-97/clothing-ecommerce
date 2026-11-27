'use client';

import React, { useState } from 'react';
import { Breadcrumb, Button, Input, toast } from '@/components/shared';
import { useBusinessSettings } from '@/features/store-settings';
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2 } from 'lucide-react';

export default function ContactPage() {
  const { storeName, supportEmail, supportPhone, address, operatingHours } = useBusinessSettings();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'order_support',
    message: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      toast.error('Please complete all required fields.');
      return;
    }

    setIsSubmitting(true);
    // Simulate brief concierge dispatch
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSubmitted(true);
      toast.success('Your message has been received by our Client Concierge.');
    }, 600);
  };

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Client Concierge & Contact' },
          ]}
          className="mb-8"
        />

        <header className="mb-12 border-b border-[#E8E5DF] pb-8">
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Personal Assistance
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            The Client Concierge
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#55534E] leading-relaxed max-w-2xl">
            Whether inquiring about order status, seeking styling guidance, or connecting with {storeName}, our client support team is ready to assist.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Contact Information & Flagship Coordinates */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-6">
              <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
                Direct Channels
              </h2>

              <div className="space-y-4 text-xs">
                <div className="flex items-start gap-3.5 p-4 bg-white border border-[#E8E5DF]">
                  <Phone className="h-4 w-4 text-[#9E8975] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[#141413] block">Telephone &amp; WhatsApp Concierge</span>
                    <a href={`tel:${supportPhone}`} className="text-[#55534E] hover:text-[#141413] transition-colors mt-0.5 block">
                      {supportPhone}
                    </a>
                    <span className="text-[10px] text-[#9E8975] mt-1 block">Instant response during business hours</span>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4 bg-white border border-[#E8E5DF]">
                  <Mail className="h-4 w-4 text-[#9E8975] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[#141413] block">Electronic Correspondence</span>
                    <a href={`mailto:${supportEmail}`} className="text-[#55534E] hover:text-[#141413] transition-colors mt-0.5 block">
                      {supportEmail}
                    </a>
                    <span className="text-[10px] text-[#9E8975] mt-1 block">Replies within 12 business hours</span>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4 bg-white border border-[#E8E5DF]">
                  <Clock className="h-4 w-4 text-[#9E8975] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[#141413] block">Concierge Hours</span>
                    <p className="text-[#55534E] mt-0.5">{operatingHours}</p>
                    <p className="text-[#706E6B]">Sunday: Closed</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4 bg-white border border-[#E8E5DF]">
                  <MapPin className="h-4 w-4 text-[#9E8975] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[#141413] block">{storeName} Studio</span>
                    <p className="text-[#55534E] mt-0.5 leading-relaxed">
                      {address}
                    </p>
                    <span className="text-[10px] text-[#9E8975] mt-1.5 block">Private consultations by prior appointment</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Concierge Message Form */}
          <div className="lg:col-span-7">
            <div className="bg-white border border-[#E8E5DF] p-6 sm:p-8">
              <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413] mb-2">
                Send a Message to Concierge
              </h2>
              <p className="text-xs text-[#706E6B] font-light mb-6">
                Please provide your details and enquiry specifics. A senior client advisor will attend to your request.
              </p>

              {isSubmitted ? (
                <div className="py-12 text-center space-y-4">
                  <div className="h-12 w-12 rounded-full bg-[#ECFDF5] text-[#059669] mx-auto flex items-center justify-center">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h3 className="font-serif text-xl text-[#141413]">Message Received</h3>
                  <p className="text-xs text-[#706E6B] max-w-sm mx-auto leading-relaxed">
                    Thank you, {formData.name}. Your correspondence has been logged. Our concierge will reach out via email or phone within 12 business hours.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsSubmitted(false);
                      setFormData({ name: '', email: '', phone: '', subject: 'order_support', message: '' });
                    }}
                  >
                    Send Another Inquiry
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-medium text-[#141413] uppercase tracking-wider block">
                        Full Name *
                      </label>
                      <Input
                        type="text"
                        required
                        placeholder="e.g. Ananya Sharma"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-medium text-[#141413] uppercase tracking-wider block">
                        Email Address *
                      </label>
                      <Input
                        type="email"
                        required
                        placeholder="ananya@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-medium text-[#141413] uppercase tracking-wider block">
                        Telephone Number (Optional)
                      </label>
                      <Input
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-medium text-[#141413] uppercase tracking-wider block">
                        Enquiry Nature *
                      </label>
                      <select
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        className="w-full h-10 px-3 bg-white border border-[#E8E5DF] text-xs text-[#141413] rounded-xs focus:outline-hidden focus:border-[#141413] focus:ring-1 focus:ring-[#141413]"
                      >
                        <option value="order_support">Order & Delivery Assistance</option>
                        <option value="returns">Exchange or Return Authorization</option>
                        <option value="bespoke">Bespoke Fitting & Couture Consultation</option>
                        <option value="sizing">Silhouette & Sizing Advice</option>
                        <option value="press">Press & Editorial Inquiries</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-[#141413] uppercase tracking-wider block">
                      Your Message *
                    </label>
                    <textarea
                      required
                      rows={5}
                      placeholder="Please convey how our concierge may assist you..."
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      className="w-full p-3 bg-white border border-[#E8E5DF] text-xs text-[#141413] rounded-xs focus:outline-hidden focus:border-[#141413] focus:ring-1 focus:ring-[#141413] resize-none"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="w-full mt-2"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      'Dispatching to Concierge...'
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5 mr-2" />
                        Transmit Inquiry
                      </>
                    )}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
