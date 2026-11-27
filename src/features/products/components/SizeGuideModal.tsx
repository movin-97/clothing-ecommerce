'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/shared';

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  category?: string;
}

interface MeasurementRow {
  size: string;
  bustIn: string;
  waistIn: string;
  hipIn: string;
  lengthIn: string;
  bustCm: string;
  waistCm: string;
  hipCm: string;
  lengthCm: string;
}

const MEASUREMENTS: MeasurementRow[] = [
  {
    size: 'XS',
    bustIn: '32 - 33"',
    waistIn: '25 - 26"',
    hipIn: '35 - 36"',
    lengthIn: '46"',
    bustCm: '81 - 84 cm',
    waistCm: '63 - 66 cm',
    hipCm: '89 - 91 cm',
    lengthCm: '117 cm',
  },
  {
    size: 'S',
    bustIn: '34 - 35"',
    waistIn: '27 - 28"',
    hipIn: '37 - 38"',
    lengthIn: '46.5"',
    bustCm: '86 - 89 cm',
    waistCm: '68 - 71 cm',
    hipCm: '94 - 96 cm',
    lengthCm: '118 cm',
  },
  {
    size: 'M',
    bustIn: '36 - 37"',
    waistIn: '29 - 30"',
    hipIn: '39 - 40"',
    lengthIn: '47"',
    bustCm: '91 - 94 cm',
    waistCm: '73 - 76 cm',
    hipCm: '99 - 101 cm',
    lengthCm: '119 cm',
  },
  {
    size: 'L',
    bustIn: '38 - 40"',
    waistIn: '31 - 33"',
    hipIn: '41 - 43"',
    lengthIn: '47.5"',
    bustCm: '96 - 101 cm',
    waistCm: '78 - 84 cm',
    hipCm: '104 - 109 cm',
    lengthCm: '120 cm',
  },
  {
    size: 'XL',
    bustIn: '41 - 43"',
    waistIn: '34 - 36"',
    hipIn: '44 - 46"',
    lengthIn: '48"',
    bustCm: '104 - 109 cm',
    waistCm: '86 - 91 cm',
    hipCm: '111 - 116 cm',
    lengthCm: '122 cm',
  },
];

export function SizeGuideModal({
  isOpen,
  onClose,
  category = 'Garment',
}: SizeGuideModalProps) {
  const [unit, setUnit] = useState<'inches' | 'cm'>('inches');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${category} Sizing & Measurement Guide`}
      size="lg"
    >
      <div className="space-y-6 pt-1">
        {/* Unit Selector */}
        <div className="flex items-center justify-between border-b border-[#E8E5DF] pb-3">
          <p className="text-xs text-[#706E6B] font-light">
            All garments are engineered according to bespoke Elavin fit standards.
          </p>
          <div className="flex rounded-none border border-[#E8E5DF] p-0.5 bg-[#FFFFFF]">
            <button
              type="button"
              onClick={() => setUnit('inches')}
              className={`px-3 py-1 text-[11px] font-medium uppercase transition-colors ${
                unit === 'inches'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#706E6B] hover:text-[#141413]'
              }`}
            >
              Inches
            </button>
            <button
              type="button"
              onClick={() => setUnit('cm')}
              className={`px-3 py-1 text-[11px] font-medium uppercase transition-colors ${
                unit === 'cm'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#706E6B] hover:text-[#141413]'
              }`}
            >
              Centimeters
            </button>
          </div>
        </div>

        {/* Measurement Table */}
        <div className="overflow-x-auto border border-[#E8E5DF]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FBFBF9] border-b border-[#E8E5DF] text-[10.5px] uppercase tracking-[0.14em] text-[#706E6B]">
              <tr>
                <th className="py-3 px-4 font-medium">Standard Size</th>
                <th className="py-3 px-4 font-medium">Bust</th>
                <th className="py-3 px-4 font-medium">Waist</th>
                <th className="py-3 px-4 font-medium">Hip</th>
                <th className="py-3 px-4 font-medium">Garment Length</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E5DF] font-light text-[#141413]">
              {MEASUREMENTS.map((row) => (
                <tr key={row.size} className="hover:bg-[#F4F1EA]/50 transition-colors">
                  <td className="py-3 px-4 font-medium">{row.size}</td>
                  <td className="py-3 px-4">
                    {unit === 'inches' ? row.bustIn : row.bustCm}
                  </td>
                  <td className="py-3 px-4">
                    {unit === 'inches' ? row.waistIn : row.waistCm}
                  </td>
                  <td className="py-3 px-4">
                    {unit === 'inches' ? row.hipIn : row.hipCm}
                  </td>
                  <td className="py-3 px-4">
                    {unit === 'inches' ? row.lengthIn : row.lengthCm}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* How to Measure Notes */}
        <div className="rounded-none bg-[#F4F1EA]/60 p-4 border border-[#E8E5DF] space-y-2 text-xs text-[#706E6B]">
          <p className="font-medium uppercase tracking-[0.12em] text-[#141413] text-[10px]">
            How to Take Accurate Measurements:
          </p>
          <ul className="list-disc pl-4 space-y-1 font-light leading-relaxed">
            <li>
              <strong className="font-medium text-[#141413]">Bust:</strong> Measure around the fullest part of your chest with your arms relaxed at your sides.
            </li>
            <li>
              <strong className="font-medium text-[#141413]">Waist:</strong> Measure around your natural waistline, typically narrowest point above your navel.
            </li>
            <li>
              <strong className="font-medium text-[#141413]">Hip:</strong> Measure around the fullest part of your hips with feet placed together.
            </li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}
