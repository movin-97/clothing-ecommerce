// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: download-invoice-pdf
// Generates & streams canonical A4 PDF Tax Invoices from immutable DB snapshots.
// Strictly enforces authenticated customer ownership or active staff RBAC.
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'https://esm.sh/pdf-lib@1.17.1';
import { buildCorsHeaders } from '../_shared/cors.ts';

export const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://elavinfashionhub.elavintechsolution.in',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Expose-Headers': 'Content-Disposition',
  'Vary': 'Origin',
};

interface SnapshotAddress {
  name: string;
  phone?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  country?: string;
  stateCode?: string;
  gstin?: string;
}

interface SnapshotItem {
  serialNo: number;
  description: string;
  hsnCode: string;
  sku: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxableValue: number;
  gstRate: number;
  cgstRate?: number;
  cgstAmount?: number;
  sgstRate?: number;
  sgstAmount?: number;
  igstRate?: number;
  igstAmount?: number;
  taxAmount: number;
  totalAmount: number;
}

interface CanonicalSnapshot {
  documentTitle?: string;
  copyLabel?: string;
  invoiceNumber: string;
  invoiceDate: string;
  orderNumber: string;
  orderDate: string;
  placeOfSupply: string;
  placeOfSupplyStateCode: string;
  reverseCharge: string;
  isIntraState: boolean;
  seller: {
    legalName: string;
    tradeName: string;
    logoUrl?: string;
    address: string;
    city?: string;
    state: string;
    stateCode?: string;
    pincode?: string;
    gstin: string;
    email?: string;
    phone?: string;
    authorizedSignatoryName?: string;
  };
  billingAddress: SnapshotAddress;
  shippingAddress: SnapshotAddress;
  items: SnapshotItem[];
  summary: {
    productSubtotal: number;
    productDiscounts: number;
    couponDiscount: number;
    couponCode?: string;
    shippingCharge: number;
    taxableSubtotal: number;
    cgstTotal: number;
    sgstTotal: number;
    igstTotal: number;
    totalTax: number;
    finalInvoiceTotal: number;
    amountPaid: number;
    outstandingAmount: number;
    refundedAmount?: number;
  };
  grandTotalInWords: string;
  paymentDetails: {
    paymentGateway: string;
    paymentStatus: string;
    paymentMode: string;
    transactionReference: string;
    paymentDateTime?: string;
    paidAmount: number;
  };
}

function safeAscii(input: unknown): string {
  return String(input ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fmtRs(amount: number): string {
  const val = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = safeAscii(text);
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildPdfFilename(invoiceNumber: string): string {
  const clean = invoiceNumber.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return `ELAVIN-INV-${clean || 'TAX-INVOICE'}.pdf`;
}

async function renderInvoicePdf(snapshot: CanonicalSnapshot): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Tax Invoice ${safeAscii(snapshot.invoiceNumber)}`);
  pdfDoc.setAuthor(safeAscii(snapshot.seller.legalName || 'Elavin Fashion Hub'));

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28; // A4 portrait width (pt)
  const PAGE_H = 841.89; // A4 portrait height (pt)
  const MARGIN = 36;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const BOTTOM_LIMIT = 52;

  const BLACK = rgb(0.08, 0.08, 0.08);
  const MUTED = rgb(0.38, 0.37, 0.36);
  const BORDER = rgb(0.84, 0.83, 0.80);
  const LIGHT_BG = rgb(0.97, 0.96, 0.94);

  let page: PDFPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const drawText = (
    text: string,
    x: number,
    yPos: number,
    opts: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; align?: 'left' | 'right'; maxWidth?: number } = {}
  ) => {
    const font = opts.font ?? fontRegular;
    const size = opts.size ?? 8.5;
    const color = opts.color ?? BLACK;
    const clean = safeAscii(text);
    const width = font.widthOfTextAtSize(clean, size);
    const drawX = opts.align === 'right' ? x - width : x;
    page.drawText(clean, { x: drawX, y: yPos, size, font, color });
  };

  const drawLine = (x1: number, y1: number, x2: number, y2: number, thickness = 0.6, color = BORDER) => {
    page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness, color });
  };

  const ensureSpace = (needed: number, redrawTableHeader = false) => {
    if (y - needed >= BOTTOM_LIMIT) return;
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
    drawText(
      `Tax Invoice ${snapshot.invoiceNumber} (Continued)`,
      MARGIN,
      y,
      { font: fontBold, size: 8, color: MUTED }
    );
    drawText(`Order: ${snapshot.orderNumber}`, PAGE_W - MARGIN, y, {
      font: fontRegular,
      size: 8,
      color: MUTED,
      align: 'right',
    });
    y -= 14;
    drawLine(MARGIN, y, PAGE_W - MARGIN, y, 0.8, BLACK);
    y -= 12;
    if (redrawTableHeader) {
      drawTableHeader();
    }
  };

  // Optional Seller Logo (HTTPS public hosts only; PNG/JPG only; ignore failures silently)
  let logoDrawn = false;
  if (snapshot.seller.logoUrl) {
    try {
      const parsedLogoUrl = new URL(snapshot.seller.logoUrl);
      const hostname = parsedLogoUrl.hostname.toLowerCase();
      const isPrivateHost =
        hostname === 'localhost' ||
        hostname.endsWith('.local') ||
        hostname.startsWith('127.') ||
        hostname.startsWith('10.') ||
        hostname.startsWith('169.254.') ||
        hostname.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
        hostname === '[::1]';
      if (parsedLogoUrl.protocol !== 'https:' || isPrivateHost) {
        throw new Error('Blocked unsafe logo URL');
      }
      const logoRes = await fetch(parsedLogoUrl.toString());
      if (logoRes.ok) {
        const bytes = new Uint8Array(await logoRes.arrayBuffer());
        const ct = (logoRes.headers.get('content-type') || '').toLowerCase();
        const img = ct.includes('png')
          ? await pdfDoc.embedPng(bytes)
          : ct.includes('jpg') || ct.includes('jpeg')
            ? await pdfDoc.embedJpg(bytes)
            : null;
        if (img) {
          const dims = img.scaleToFit(90, 32);
          page.drawImage(img, { x: MARGIN, y: y - dims.height + 6, width: dims.width, height: dims.height });
          logoDrawn = true;
        }
      }
    } catch {
      // Fallback to typographic brand header
    }
  }

  // 1. HEADER
  const headerTopY = y;
  if (!logoDrawn) {
    drawText((snapshot.seller.tradeName || 'ELAVIN FASHION HUB').toUpperCase(), MARGIN, y, {
      font: fontBold,
      size: 14,
      color: BLACK,
    });
    y -= 14;
  } else {
    y -= 30;
  }

  drawText(snapshot.seller.legalName, MARGIN, y, { font: fontBold, size: 9, color: BLACK });
  y -= 11;
  const sellerAddrLines = wrapText(
    [
      snapshot.seller.address,
      [snapshot.seller.city, snapshot.seller.state, snapshot.seller.pincode].filter(Boolean).join(', '),
    ]
      .filter(Boolean)
      .join(', '),
    fontRegular,
    8,
    300
  );
  for (const line of sellerAddrLines) {
    drawText(line, MARGIN, y, { size: 8, color: MUTED });
    y -= 10;
  }
  drawText(`GSTIN: ${snapshot.seller.gstin}`, MARGIN, y, { font: fontBold, size: 8.5, color: BLACK });
  y -= 10;
  const contactLine = [
    snapshot.seller.email ? `Email: ${snapshot.seller.email}` : '',
    snapshot.seller.phone ? `Phone: ${snapshot.seller.phone}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) {
    drawText(contactLine, MARGIN, y, { size: 7.5, color: MUTED });
    y -= 10;
  }

  // Right column header: Document title & invoice meta
  let ry = headerTopY;
  drawText(snapshot.documentTitle || 'TAX INVOICE', PAGE_W - MARGIN, ry, {
    font: fontBold,
    size: 13,
    align: 'right',
  });
  ry -= 12;
  drawText(`(${snapshot.copyLabel || 'Original for Recipient'})`, PAGE_W - MARGIN, ry, {
    size: 7.5,
    color: MUTED,
    align: 'right',
  });
  ry -= 13;
  drawText(`Invoice No: ${snapshot.invoiceNumber}`, PAGE_W - MARGIN, ry, {
    font: fontBold,
    size: 8.5,
    align: 'right',
  });
  ry -= 11;
  drawText(`Invoice Date: ${snapshot.invoiceDate}`, PAGE_W - MARGIN, ry, {
    size: 8,
    color: MUTED,
    align: 'right',
  });
  ry -= 11;
  drawText(`Order ID: ${snapshot.orderNumber}`, PAGE_W - MARGIN, ry, {
    font: fontBold,
    size: 8,
    align: 'right',
  });
  ry -= 11;
  drawText(`Order Date: ${snapshot.orderDate}`, PAGE_W - MARGIN, ry, {
    size: 8,
    color: MUTED,
    align: 'right',
  });

  y = Math.min(y, ry) - 8;
  drawLine(MARGIN, y, PAGE_W - MARGIN, y, 1.2, BLACK);
  y -= 14;

  // 2. ORDER & PAYMENT META BAR
  page.drawRectangle({
    x: MARGIN,
    y: y - 26,
    width: CONTENT_W,
    height: 30,
    color: LIGHT_BG,
    borderColor: BORDER,
    borderWidth: 0.6,
  });
  drawText(`Place of Supply: ${snapshot.placeOfSupply} (Code: ${snapshot.placeOfSupplyStateCode})`, MARGIN + 8, y - 8, {
    font: fontBold,
    size: 8,
  });
  drawText(`Reverse Charge: ${snapshot.reverseCharge}`, PAGE_W - MARGIN - 8, y - 8, {
    size: 8,
    align: 'right',
  });
  drawText(
    `Payment Mode: ${snapshot.paymentDetails.paymentMode}   |   Status: ${snapshot.paymentDetails.paymentStatus}`,
    MARGIN + 8,
    y - 20,
    { size: 7.5, color: MUTED }
  );
  drawText(
    `Txn Ref: ${snapshot.paymentDetails.transactionReference}`,
    PAGE_W - MARGIN - 8,
    y - 20,
    { size: 7.5, color: MUTED, align: 'right' }
  );
  y -= 38;

  // 3. BILLING & SHIPPING ADDRESSES
  const colW = (CONTENT_W - 14) / 2;
  const addrStartY = y;
  const drawAddressBlock = (title: string, addr: SnapshotAddress, startX: number): number => {
    let ay = addrStartY;
    drawText(title.toUpperCase(), startX, ay, { font: fontBold, size: 7.5, color: MUTED });
    ay -= 11;
    drawText(addr.name, startX, ay, { font: fontBold, size: 8.5 });
    ay -= 10;
    const fullAddr = [
      addr.addressLine1,
      addr.addressLine2,
      `${addr.city}, ${addr.state} - ${addr.pincode}`,
      addr.country || 'India',
    ]
      .filter(Boolean)
      .join(', ');
    for (const ln of wrapText(fullAddr, fontRegular, 8, colW)) {
      drawText(ln, startX, ay, { size: 8, color: MUTED });
      ay -= 10;
    }
    if (addr.phone) {
      drawText(`Phone: ${addr.phone}`, startX, ay, { size: 8, color: MUTED });
      ay -= 10;
    }
    if (addr.gstin) {
      drawText(`Recipient GSTIN/UIN: ${addr.gstin}`, startX, ay, { font: fontBold, size: 8 });
      ay -= 10;
    }
    return ay;
  };

  const billEndY = drawAddressBlock('Billing Address', snapshot.billingAddress, MARGIN);
  const shipEndY = drawAddressBlock('Shipping Address', snapshot.shippingAddress, MARGIN + colW + 14);
  y = Math.min(billEndY, shipEndY) - 8;
  drawLine(MARGIN, y, PAGE_W - MARGIN, y, 0.6, BORDER);
  y -= 14;

  // 4. PRODUCT DETAILS TABLE
  // Column X positions inside CONTENT_W (523.28pt)
  const COL = {
    sl: MARGIN + 4,
    desc: MARGIN + 22,
    hsn: MARGIN + 215,
    qty: MARGIN + 258,
    rate: MARGIN + 298,
    disc: MARGIN + 340,
    taxable: MARGIN + 392,
    taxRate: MARGIN + 432,
    taxAmt: MARGIN + 474,
    total: PAGE_W - MARGIN - 4,
  };

  function drawTableHeader() {
    page.drawRectangle({
      x: MARGIN,
      y: y - 14,
      width: CONTENT_W,
      height: 18,
      color: BLACK,
    });
    const white = rgb(1, 1, 1);
    drawText('Sl', COL.sl, y - 9, { font: fontBold, size: 7, color: white });
    drawText('Description / SKU / Variant', COL.desc, y - 9, { font: fontBold, size: 7, color: white });
    drawText('HSN', COL.hsn, y - 9, { font: fontBold, size: 7, color: white });
    drawText('Qty', COL.qty, y - 9, { font: fontBold, size: 7, color: white, align: 'right' });
    drawText('Rate', COL.rate, y - 9, { font: fontBold, size: 7, color: white, align: 'right' });
    drawText('Disc', COL.disc, y - 9, { font: fontBold, size: 7, color: white, align: 'right' });
    drawText('Taxable', COL.taxable, y - 9, { font: fontBold, size: 7, color: white, align: 'right' });
    drawText('GST', COL.taxRate, y - 9, { font: fontBold, size: 7, color: white, align: 'right' });
    drawText('Tax', COL.taxAmt, y - 9, { font: fontBold, size: 7, color: white, align: 'right' });
    drawText('Total', COL.total, y - 9, { font: fontBold, size: 7, color: white, align: 'right' });
    y -= 22;
  }

  drawTableHeader();

  for (const item of snapshot.items) {
    const titleLines = wrapText(item.description, fontBold, 8, 185);
    const metaLine = `SKU: ${item.sku} | Size: ${item.size} | Color: ${item.color}`;
    const rowHeight = Math.max(24, titleLines.length * 10 + 14);
    ensureSpace(rowHeight + 6, true);

    const rowTopY = y;
    drawText(String(item.serialNo), COL.sl, rowTopY, { size: 8, color: MUTED });
    let dy = rowTopY;
    for (const tl of titleLines) {
      drawText(tl, COL.desc, dy, { font: fontBold, size: 8 });
      dy -= 10;
    }
    drawText(metaLine, COL.desc, dy, { size: 7, color: MUTED });

    const isNetUnitPrice =
      item.discount > 0 &&
      item.quantity > 0 &&
      Math.abs(item.unitPrice * item.quantity - item.totalAmount) < 0.05;
    const displayUnitPrice = isNetUnitPrice
      ? Number(((item.totalAmount + item.discount) / item.quantity).toFixed(2))
      : item.unitPrice;

    drawText(item.hsnCode, COL.hsn, rowTopY, { size: 7.5, color: MUTED });
    drawText(String(item.quantity), COL.qty, rowTopY, { size: 8, align: 'right' });
    drawText(displayUnitPrice.toFixed(2), COL.rate, rowTopY, { size: 8, align: 'right' });
    drawText(item.discount > 0 ? item.discount.toFixed(2) : '0.00', COL.disc, rowTopY, {
      size: 7.5,
      color: MUTED,
      align: 'right',
    });
    drawText(item.taxableValue.toFixed(2), COL.taxable, rowTopY, { size: 8, align: 'right' });
    drawText(`${Math.round(item.gstRate * 100)}%`, COL.taxRate, rowTopY, {
      size: 7.5,
      color: MUTED,
      align: 'right',
    });
    drawText(item.taxAmount.toFixed(2), COL.taxAmt, rowTopY, { size: 8, align: 'right' });
    drawText(item.totalAmount.toFixed(2), COL.total, rowTopY, { font: fontBold, size: 8, align: 'right' });

    y -= rowHeight;
    drawLine(MARGIN, y + 4, PAGE_W - MARGIN, y + 4, 0.4, BORDER);
  }

  y -= 8;

  // 5. GST & ORDER TOTAL SUMMARY
  ensureSpace(165, false);
  const sumLeftW = 265;
  const sumRightX = MARGIN + sumLeftW + 18;
  const sumStartY = y;

  // Left: Amount in Words + Payment Ledger
  drawText('AMOUNT IN WORDS', MARGIN, y, { font: fontBold, size: 7.5, color: MUTED });
  y -= 11;
  for (const wl of wrapText(snapshot.grandTotalInWords, fontBold, 8.5, sumLeftW)) {
    drawText(wl, MARGIN, y, { font: fontBold, size: 8.5 });
    y -= 10;
  }
  y -= 6;
  drawText('PAYMENT DETAILS', MARGIN, y, { font: fontBold, size: 7.5, color: MUTED });
  y -= 10;
  drawText(`Gateway: ${snapshot.paymentDetails.paymentGateway}`, MARGIN, y, { size: 8 });
  y -= 10;
  drawText(`Paid Amount: ${fmtRs(snapshot.paymentDetails.paidAmount)} (${snapshot.paymentDetails.paymentStatus})`, MARGIN, y, {
    size: 8,
  });
  y -= 10;
  if (snapshot.paymentDetails.paymentDateTime) {
    drawText(`Paid On: ${snapshot.paymentDetails.paymentDateTime}`, MARGIN, y, { size: 7.5, color: MUTED });
    y -= 10;
  }

  // Right: Financial & Tax Summary Table
  let sy = sumStartY;
  const addSummaryRow = (label: string, value: string, bold = false, color = BLACK) => {
    drawText(label, sumRightX, sy, { font: bold ? fontBold : fontRegular, size: bold ? 9 : 8, color: bold ? BLACK : MUTED });
    drawText(value, PAGE_W - MARGIN, sy, { font: bold ? fontBold : fontRegular, size: bold ? 9.5 : 8, color, align: 'right' });
    sy -= 12;
  };

  addSummaryRow('Product Subtotal (Incl. GST)', fmtRs(snapshot.summary.productSubtotal));
  if (snapshot.summary.productDiscounts > 0) {
    addSummaryRow('Product Discounts', `-${fmtRs(snapshot.summary.productDiscounts)}`);
  }
  if (snapshot.summary.couponDiscount > 0) {
    addSummaryRow(
      `Coupon Discount${snapshot.summary.couponCode ? ` (${snapshot.summary.couponCode})` : ''}`,
      `-${fmtRs(snapshot.summary.couponDiscount)}`
    );
  }
  addSummaryRow(
    'Shipping Charge',
    snapshot.summary.shippingCharge === 0 ? 'FREE' : fmtRs(snapshot.summary.shippingCharge)
  );
  addSummaryRow('Taxable Subtotal (Excl. GST)', fmtRs(snapshot.summary.taxableSubtotal));
  if (snapshot.isIntraState) {
    addSummaryRow('CGST', fmtRs(snapshot.summary.cgstTotal));
    addSummaryRow('SGST', fmtRs(snapshot.summary.sgstTotal));
    addSummaryRow('Total GST', fmtRs(snapshot.summary.totalTax));
  } else {
    addSummaryRow('IGST', fmtRs(snapshot.summary.igstTotal));
  }
  drawLine(sumRightX, sy + 5, PAGE_W - MARGIN, sy + 5, 1, BLACK);
  sy -= 4;
  addSummaryRow('Final Invoice Total', fmtRs(snapshot.summary.finalInvoiceTotal), true);
  addSummaryRow('Amount Paid', fmtRs(snapshot.paymentDetails.paidAmount));
  addSummaryRow(
    'Balance Due',
    fmtRs(Math.max(0, snapshot.summary.outstandingAmount)),
    snapshot.summary.outstandingAmount > 0
  );

  y = Math.min(y, sy) - 12;

  // 6. DECLARATION & COMPANY IDENTITY FOOTER
  ensureSpace(64, false);
  drawLine(MARGIN, y, PAGE_W - MARGIN, y, 0.6, BORDER);
  y -= 12;
  drawText(
    'Declaration: We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.',
    MARGIN,
    y,
    { size: 7.5, color: MUTED }
  );
  drawText(`For ${snapshot.seller.legalName}`, PAGE_W - MARGIN, y, {
    font: fontBold,
    size: 8,
    align: 'right',
  });
  y -= 18;
  drawText('This is a computer-generated Tax Invoice and does not require a physical signature.', MARGIN, y, {
    size: 7.5,
    color: MUTED,
  });
  if (snapshot.seller.authorizedSignatoryName) {
    drawText(snapshot.seller.authorizedSignatoryName, PAGE_W - MARGIN, y, {
      font: fontBold,
      size: 8,
      align: 'right',
    });
  }

  // Page numbers across all pages
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    p.drawText(`Page ${idx + 1} of ${totalPages}`, {
      x: PAGE_W - MARGIN - 45,
      y: 22,
      size: 7.5,
      font: fontRegular,
      color: MUTED,
    });
  });

  return await pdfDoc.save();
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req, { 'Access-Control-Expose-Headers': 'Content-Disposition' });
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      return new Response(JSON.stringify({ error: 'Server environment is misconfigured.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return new Response(JSON.stringify({ error: 'Authentication required.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const url = new URL(req.url);
    const orderId = (url.searchParams.get('orderId') || '').trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
      return new Response(JSON.stringify({ error: 'Valid orderId is required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify caller identity using Supabase Auth
    const supabaseAuth = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const {
      data: { user },
      error: userErr,
    } = await supabaseAuth.auth.getUser(token);

    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Invalid or expired session.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Check staff role & invoice access permission (least privilege)
    const { data: staffRow } = await supabaseAdmin
      .from('staff_roles')
      .select('role, permissions, is_active')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();

    const staffRole = staffRow?.role ? String(staffRow.role) : '';
    const staffPerms = Array.isArray(staffRow?.permissions) ? (staffRow.permissions as string[]) : [];
    const isStaff =
      Boolean(staffRow) &&
      (['SuperAdmin', 'OrderManager', 'FinanceManager', 'CustomerSupport'].includes(staffRole) ||
        staffPerms.includes('ORDER_VIEW') ||
        staffPerms.includes('PAYMENT_VIEW') ||
        staffPerms.includes('FINANCE_REPORT_VIEW'));

    // Fetch canonical issued invoice
    const { data: invoiceRow, error: invErr } = await supabaseAdmin
      .from('invoices')
      .select('id, order_id, customer_id, invoice_number, status, snapshot')
      .eq('order_id', orderId)
      .eq('status', 'ISSUED')
      .maybeSingle();

    if (invErr) {
      return new Response(JSON.stringify({ error: 'Failed to retrieve invoice record.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!invoiceRow) {
      return new Response(
        JSON.stringify({ error: 'Tax invoice has not been issued for this order yet.' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Strict ownership enforcement: non-staff must own the order/invoice
    if (!isStaff) {
      let ownerCustomerId = invoiceRow.customer_id as string | null;
      if (!ownerCustomerId) {
        const { data: orderRow } = await supabaseAdmin
          .from('orders')
          .select('customer_id')
          .eq('id', orderId)
          .maybeSingle();
        ownerCustomerId = (orderRow?.customer_id as string | null) ?? null;
      }

      if (!ownerCustomerId || ownerCustomerId !== user.id) {
        return new Response(JSON.stringify({ error: 'Forbidden: you do not own this invoice.' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const pdfBytes = await renderInvoicePdf(invoiceRow.snapshot as CanonicalSnapshot);
    const filename = buildPdfFilename(String(invoiceRow.invoice_number));

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    console.error('[download-invoice-pdf] Unhandled error:', err);
    return new Response(JSON.stringify({ error: 'Failed to generate invoice PDF.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
