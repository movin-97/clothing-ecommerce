// ==============================================================================
// ELAVIN FASHION HUB — Canonical Statutory Tax Invoice Types
// ==============================================================================

export interface InvoiceSellerDetails {
  legalName: string;
  tradeName: string;
  logoUrl?: string;
  address: string;
  city?: string;
  state: string;
  stateCode: string;
  pincode?: string;
  gstin: string;
  registrationType?: 'REGULAR' | 'COMPOSITION';
  email: string;
  phone: string;
  authorizedSignatoryName?: string;
  signatureImageUrl?: string;
}

export interface InvoicePartyAddress {
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  stateCode: string;
  gstin?: string;
}

export interface InvoiceLineItem {
  serialNo: number;
  description: string;
  hsnCode: string;
  hsnMissing?: boolean;
  uqc?: string;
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
  cessRate?: number;
  cessAmount?: number;
  taxAmount: number;
  totalAmount: number;
}

export interface InvoiceFinancialSummary {
  productSubtotal: number;
  totalQuantity?: number;
  productDiscounts: number;
  couponDiscount: number;
  couponCode?: string;
  shippingCharge: number;
  taxableSubtotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  cessTotal?: number;
  totalTax: number;
  finalInvoiceTotal: number;
  amountPaid: number;
  outstandingAmount: number;
  refundedAmount?: number;
}

export interface InvoicePaymentDetails {
  paymentGateway: string;
  paymentStatus: string;
  paymentMode: string;
  transactionReference: string;
  paymentDateTime?: string;
  paidAmount: number;
}

export interface CanonicalTaxInvoiceSnapshot {
  documentTitle: 'TAX INVOICE';
  copyLabel: 'Original for Recipient';
  invoiceNumber: string;
  invoiceDate: string;
  invoiceDateIso: string;
  financialYear: string;
  orderId: string;
  orderNumber: string;
  orderDate: string;
  placeOfSupply: string;
  placeOfSupplyStateCode: string;
  customerGstCategory?: 'B2B' | 'B2C';
  salesChannel?: string;
  reverseCharge: 'No';
  isIntraState: boolean;
  seller: InvoiceSellerDetails;
  billingAddress: InvoicePartyAddress;
  shippingAddress: InvoicePartyAddress;
  items: InvoiceLineItem[];
  summary: InvoiceFinancialSummary;
  grandTotalInWords: string;
  paymentDetails: InvoicePaymentDetails;
}

export type InvoiceRecordStatus = 'ISSUED' | 'CANCELLED' | 'REVISED';

export interface InvoiceRecord {
  id: string;
  orderId: string;
  customerId: string | null;
  invoiceNumber: string;
  financialYear: string;
  sequenceNumber: number;
  invoiceDate: string;
  status: InvoiceRecordStatus;
  snapshot: CanonicalTaxInvoiceSnapshot;
  pdfStoragePath?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SellerSettingsValidation {
  valid: boolean;
  missingFields: string[];
}
