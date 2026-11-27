// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Core Domain Types & Branded Identifiers
// ==============================================================================

export type Brand<T, B> = T & { readonly __brand: B };

export type ProductId = Brand<string, 'ProductId'>;
export type SKU = Brand<string, 'SKU'>;
export type OrderId = Brand<string, 'OrderId'>;
export type CustomerId = Brand<string, 'CustomerId'>;
export type PaymentId = Brand<string, 'PaymentId'>;

// ------------------------------------------------------------------------------
// Staff Roles & Permissions
// ------------------------------------------------------------------------------

export type StaffRole =
  | 'SuperAdmin'
  | 'ProductManager'
  | 'InventoryManager'
  | 'OrderManager'
  | 'FinanceManager'
  | 'MarketingManager'
  | 'ProcurementManager'
  | 'CustomerSupport'
  | 'Analyst';

export type Permission =
  | 'DASHBOARD_VIEW'
  | 'PRODUCT_VIEW'
  | 'PRODUCT_CREATE'
  | 'PRODUCT_UPDATE'
  | 'PRODUCT_DELETE'
  | 'PRODUCT_PUBLISH'
  | 'CATEGORY_MANAGE'
  | 'COLLECTION_MANAGE'
  | 'INVENTORY_VIEW'
  | 'INVENTORY_ADJUST'
  | 'INVENTORY_RECONCILE'
  | 'WAREHOUSE_MANAGE'
  | 'PROCUREMENT_VIEW'
  | 'PROCUREMENT_CREATE'
  | 'PROCUREMENT_APPROVE'
  | 'PROCUREMENT_RECEIVE'
  | 'SUPPLIER_PAYMENT_RECORD'
  | 'ORDER_VIEW'
  | 'ORDER_UPDATE_STATUS'
  | 'ORDER_CANCEL'
  | 'ORDER_DISPATCH'
  | 'CUSTOMER_VIEW'
  | 'CUSTOMER_NOTE_CREATE'
  | 'CUSTOMER_EDIT'
  | 'PAYMENT_VIEW'
  | 'PAYMENT_RECONCILE'
  | 'PAYMENT_REFUND_EXECUTE'
  | 'RETURN_VIEW'
  | 'RETURN_REVIEW'
  | 'RETURN_APPROVE'
  | 'RETURN_QC_INSPECT'
  | 'EXCHANGE_MANAGE'
  | 'COUPON_VIEW'
  | 'COUPON_CREATE'
  | 'COUPON_UPDATE'
  | 'COUPON_DELETE'
  | 'MARKETING_MANAGE'
  | 'REVIEW_VIEW'
  | 'REVIEW_MODERATE'
  | 'REVIEW_REPLY'
  | 'CMS_VIEW'
  | 'CMS_EDIT'
  | 'CMS_PUBLISH'
  | 'SHIPPING_VIEW'
  | 'SHIPPING_AWB_RECORD'
  | 'MANIFEST_GENERATE'
  | 'REPORT_VIEW'
  | 'REPORT_EXPORT'
  | 'FINANCE_REPORT_VIEW'
  | 'GST_EXPORT'
  | 'PNL_VIEW'
  | 'STAFF_VIEW'
  | 'STAFF_MANAGE'
  | 'STAFF_INVITE'
  | 'STAFF_UPDATE_ROLE'
  | 'ROLE_MANAGE'
  | 'STORE_SETTINGS_VIEW'
  | 'STORE_SETTINGS_EDIT'
  | 'AUDIT_LOG_VIEW';

export interface StaffCustomClaims {
  isStaff: true;
  role: StaffRole;
  permissions: Permission[];
}

// ------------------------------------------------------------------------------
// Core Commerce Lifecycle States
// ------------------------------------------------------------------------------

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'ORDER_PLACED'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'ALLOCATED'
  | 'PACKED'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'CANCELLED'
  | 'RTO_INITIATED'
  | 'RTO_DELIVERED'
  | 'RETURN_INITIATED'
  | 'RETURNED';

export type PaymentStatus =
  | 'CREATED'
  | 'AUTHORIZED'
  | 'CAPTURED'
  | 'FAILED'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export type InventoryReservationStatus =
  | 'RESERVED'
  | 'COMMITTED'
  | 'EXPIRED'
  | 'RELEASED';

// ------------------------------------------------------------------------------
// Customer & Address Domain Models
// ------------------------------------------------------------------------------

export type AddressType = 'HOME' | 'WORK' | 'OTHER';

export interface AddressObject {
  id: string;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  stateCode?: string;
  pincode: string;
  country: 'India';
  isDefault: boolean;
  addressType: AddressType;
}

export type CustomerAccountStatus = 'ACTIVE' | 'FLAGGED_RTO' | 'SUSPENDED';

export interface DpdpConsent {
  hasConsented: boolean;
  consentTimestamp: string;
  ipAddress?: string;
}

export interface CustomerUser {
  id: string; // Auth User UUID
  phoneNumber: string;
  email: string | null;
  displayName: string;
  addresses: AddressObject[];
  accountStatus: CustomerAccountStatus;
  dpdpConsent?: DpdpConsent;
  createdAt?: string;
  updatedAt?: string;
}

// ------------------------------------------------------------------------------
// Admin Operational Domain Entities
// ------------------------------------------------------------------------------

export interface Vendor {
  id: string;
  code: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  pan?: string;
  address?: string;
  state?: string;
  pincode?: string;
  paymentTerms: string;
  bankDetails?: Record<string, unknown>;
  notes?: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export type PurchaseOrderStatus =
  | 'DRAFT'
  | 'ORDERED'
  | 'PARTIALLY_RECEIVED'
  | 'FULLY_RECEIVED'
  | 'CANCELLED'
  | 'CLOSED';

export interface PurchaseOrderItem {
  id: string;
  poId: string;
  productId?: string;
  sku: string;
  productName: string;
  size: string;
  orderedQuantity: number;
  receivedQuantity: number;
  unitCost: number;
  gstRate: number;
  gstAmount: number;
  lineTotal: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  vendorId: string;
  vendorName?: string;
  orderDate: string;
  expectedDeliveryDate?: string;
  deliveryLocation: string;
  paymentTerms: string;
  status: PurchaseOrderStatus;
  subtotal: number;
  taxAmount: number;
  grandTotal: number;
  notes?: string;
  items?: PurchaseOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface GoodsReceipt {
  id: string;
  grnNumber: string;
  poId: string;
  poNumber?: string;
  vendorId: string;
  vendorName?: string;
  receivedDate: string;
  inspectionNotes?: string;
  receivedBy?: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  sku: string;
  productId?: string;
  productName?: string;
  movementType:
    | 'PURCHASE_RECEIPT'
    | 'SALE_DEDUCTION'
    | 'MANUAL_ADJUSTMENT'
    | 'DAMAGE'
    | 'RETURN_RESTOCK'
    | 'CYCLE_COUNT'
    | 'REVERSAL';
  quantityChange: number;
  previousStock: number;
  newStock: number;
  referenceId?: string;
  reason?: string;
  notes?: string;
  staffId?: string;
  staffName?: string;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  usageLimit?: number;
  perCustomerLimit?: number;
  eligibleProductIds?: string[];
  eligibleCategorySlugs?: string[];
  usedCount: number;
  validFrom: string;
  validUntil?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Campaign {
  id: string;
  name: string;
  slug: string;
  subtitle?: string;
  description?: string;
  heroImage?: string;
  provenanceTitle?: string;
  provenanceDesc?: string;
  ctaLabel?: string;
  ctaHref?: string;
  featuredProductIds?: string[];
  featuredCollectionSlugs?: string[];
  startDate: string;
  endDate?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Banner {
  id: string;
  title: string;
  imageUrl: string;
  mobileImageUrl?: string;
  altText?: string;
  destinationUrl: string;
  displayOrder: number;
  isActive: boolean;
  startDate: string;
  endDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogItem {
  id: string;
  userId?: string;
  staffEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}
