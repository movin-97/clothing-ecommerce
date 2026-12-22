'use client';

import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { AddressObject } from '@/types';

export type GuestAddressPayload = AddressObject & {
  email: string;
};

interface GuestAddressFormProps {
  value: GuestAddressPayload | null;
  onChange: (address: GuestAddressPayload | null) => void;
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export function GuestAddressForm({ value, onChange }: GuestAddressFormProps) {
  const [name, setName] = useState(value?.name ?? '');
  const [email, setEmail] = useState(value?.email ?? '');
  const [phone, setPhone] = useState(value?.phone ?? '');
  const [addressLine1, setAddressLine1] = useState(value?.addressLine1 ?? '');
  const [addressLine2, setAddressLine2] = useState(value?.addressLine2 ?? '');
  const [landmark, setLandmark] = useState(value?.landmark ?? '');
  const [city, setCity] = useState(value?.city ?? '');
  const [state, setState] = useState(value?.state ?? '');
  const [pincode, setPincode] = useState(value?.pincode ?? '');

  const emit = (next: {
    name: string;
    email: string;
    phone: string;
    addressLine1: string;
    addressLine2: string;
    landmark: string;
    city: string;
    state: string;
    pincode: string;
  }) => {
    const cleanEmail = next.email.trim().toLowerCase();
    const cleanPhone = next.phone.replace(/\D/g, '').slice(-10);
    const cleanPin = next.pincode.replace(/\D/g, '').slice(0, 6);

    const isValid =
      next.name.trim().length >= 2 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) &&
      cleanPhone.length === 10 &&
      next.addressLine1.trim().length >= 4 &&
      next.city.trim().length >= 2 &&
      next.state.trim().length >= 2 &&
      cleanPin.length === 6;

    if (!isValid) {
      onChange(null);
      return;
    }

    onChange({
      id: 'guest_checkout_address',
      name: next.name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      addressLine1: next.addressLine1.trim(),
      addressLine2: next.addressLine2.trim() || undefined,
      landmark: next.landmark.trim() || undefined,
      city: next.city.trim(),
      state: next.state.trim(),
      pincode: cleanPin,
      country: 'India',
      isDefault: false,
      addressType: 'HOME',
    });
  };

  const update = (field: string, val: string) => {
    const next = {
      name,
      email,
      phone,
      addressLine1,
      addressLine2,
      landmark,
      city,
      state,
      pincode,
      [field]: val,
    };
    if (field === 'name') setName(val);
    if (field === 'email') setEmail(val);
    if (field === 'phone') setPhone(val);
    if (field === 'addressLine1') setAddressLine1(val);
    if (field === 'addressLine2') setAddressLine2(val);
    if (field === 'landmark') setLandmark(val);
    if (field === 'city') setCity(val);
    if (field === 'state') setState(val);
    if (field === 'pincode') setPincode(val);
    emit(next);
  };

  const inputCls =
    'w-full h-10 px-3 border border-[#E8E5DF] bg-[#FBFBF9] text-sm text-[#141413] placeholder-[#706E6B] focus:border-[#141413] focus:outline-hidden';
  const labelCls = 'block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55534E] mb-1.5';

  return (
    <div className="border border-[#E8E5DF] bg-white p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between border-b border-[#E8E5DF] pb-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#141413]">
            Guest Contact &amp; Delivery
          </p>
          <p className="text-[11px] text-[#706E6B] mt-0.5">
            Used only for order confirmation, delivery updates, and secure tracking.
          </p>
        </div>
        {value && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#047857]">
            <CheckCircle2 className="h-3.5 w-3.5" /> Ready
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label htmlFor="guest-name" className={labelCls}>Full Name *</label>
          <input
            id="guest-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => update('name', e.target.value)}
            placeholder="Priya Sharma"
            className={inputCls}
            required
          />
        </div>

        <div>
          <label htmlFor="guest-email" className={labelCls}>Email Address *</label>
          <input
            id="guest-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => update('email', e.target.value)}
            placeholder="priya@example.com"
            className={inputCls}
            required
          />
        </div>

        <div>
          <label htmlFor="guest-phone" className={labelCls}>Mobile Number (10 digits) *</label>
          <input
            id="guest-phone"
            type="tel"
            autoComplete="tel"
            inputMode="numeric"
            value={phone}
            onChange={(e) => update('phone', e.target.value)}
            placeholder="9876543210"
            className={inputCls}
            required
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="guest-line1" className={labelCls}>House / Flat &amp; Street *</label>
          <input
            id="guest-line1"
            type="text"
            autoComplete="address-line1"
            value={addressLine1}
            onChange={(e) => update('addressLine1', e.target.value)}
            placeholder="Flat 402, Lotus Residency, MG Road"
            className={inputCls}
            required
          />
        </div>

        <div>
          <label htmlFor="guest-line2" className={labelCls}>Area / Locality</label>
          <input
            id="guest-line2"
            type="text"
            autoComplete="address-line2"
            value={addressLine2}
            onChange={(e) => update('addressLine2', e.target.value)}
            placeholder="Indiranagar"
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="guest-landmark" className={labelCls}>Landmark</label>
          <input
            id="guest-landmark"
            type="text"
            value={landmark}
            onChange={(e) => update('landmark', e.target.value)}
            placeholder="Near Metro Station"
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="guest-city" className={labelCls}>City *</label>
          <input
            id="guest-city"
            type="text"
            autoComplete="address-level2"
            value={city}
            onChange={(e) => update('city', e.target.value)}
            placeholder="Bengaluru"
            className={inputCls}
            required
          />
        </div>

        <div>
          <label htmlFor="guest-state" className={labelCls}>State *</label>
          <select
            id="guest-state"
            value={state}
            onChange={(e) => update('state', e.target.value)}
            className={inputCls}
            required
          >
            <option value="">Select state</option>
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="guest-pincode" className={labelCls}>PIN Code (6 digits) *</label>
          <input
            id="guest-pincode"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={pincode}
            onChange={(e) => update('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="560038"
            className={`${inputCls} max-w-[200px]`}
            required
          />
        </div>
      </div>
    </div>
  );
}
