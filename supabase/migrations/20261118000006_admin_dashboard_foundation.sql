-- ==============================================================================
-- ATELIER WOMEN — Migration 000006: Admin Dashboard & Operations Foundation
-- Procurement, Stock Movements, Marketing, Store Settings & RBAC Extension
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXTEND STAFF ROLES WITH IS_ACTIVE STATUS
-- ------------------------------------------------------------------------------
ALTER TABLE public.staff_roles
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- ------------------------------------------------------------------------------
-- 2. VENDORS / SUPPLIERS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vendors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    contact_person TEXT,
    phone TEXT,
    email TEXT,
    gstin TEXT,
    pan TEXT,
    address TEXT,
    state TEXT,
    pincode TEXT,
    payment_terms TEXT NOT NULL DEFAULT 'Net 30',
    bank_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_vendors_code ON public.vendors(code);
CREATE INDEX IF NOT EXISTS idx_vendors_status ON public.vendors(status);

-- ------------------------------------------------------------------------------
-- 3. PURCHASE ORDERS & LINE ITEMS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_number TEXT UNIQUE NOT NULL,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    order_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_delivery_date DATE,
    delivery_location TEXT NOT NULL DEFAULT 'Main Atelier Vault, Mumbai',
    payment_terms TEXT NOT NULL DEFAULT 'Net 30',
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN (
        'DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'FULLY_RECEIVED', 'CANCELLED', 'CLOSED'
    )),
    subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    grand_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_purchase_orders_vendor ON public.purchase_orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON public.purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_number ON public.purchase_orders(po_number);

CREATE TABLE IF NOT EXISTS public.purchase_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    sku TEXT NOT NULL,
    product_name TEXT NOT NULL,
    size TEXT NOT NULL,
    ordered_quantity INT NOT NULL CHECK (ordered_quantity > 0),
    received_quantity INT NOT NULL DEFAULT 0 CHECK (received_quantity >= 0),
    unit_cost NUMERIC(10, 2) NOT NULL CHECK (unit_cost >= 0),
    gst_rate NUMERIC(4, 2) NOT NULL DEFAULT 0.12 CHECK (gst_rate >= 0),
    gst_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (gst_amount >= 0),
    line_total NUMERIC(10, 2) NOT NULL CHECK (line_total >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_po_items_po ON public.purchase_order_items(po_id);
CREATE INDEX IF NOT EXISTS idx_po_items_sku ON public.purchase_order_items(sku);

-- ------------------------------------------------------------------------------
-- 4. GOODS RECEIPTS (GRN) & RECEIVED ITEMS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.goods_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    grn_number TEXT UNIQUE NOT NULL,
    po_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE RESTRICT,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    received_date DATE NOT NULL DEFAULT CURRENT_DATE,
    inspection_notes TEXT,
    received_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_goods_receipts_po ON public.goods_receipts(po_id);
CREATE INDEX IF NOT EXISTS idx_goods_receipts_vendor ON public.goods_receipts(vendor_id);

CREATE TABLE IF NOT EXISTS public.goods_receipt_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    grn_id UUID NOT NULL REFERENCES public.goods_receipts(id) ON DELETE CASCADE,
    po_item_id UUID REFERENCES public.purchase_order_items(id) ON DELETE SET NULL,
    sku TEXT NOT NULL,
    received_quantity INT NOT NULL CHECK (received_quantity >= 0),
    accepted_quantity INT NOT NULL DEFAULT 0 CHECK (accepted_quantity >= 0),
    damaged_quantity INT NOT NULL DEFAULT 0 CHECK (damaged_quantity >= 0),
    rejected_quantity INT NOT NULL DEFAULT 0 CHECK (rejected_quantity >= 0),
    rejection_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_grn_items_grn ON public.goods_receipt_items(grn_id);
CREATE INDEX IF NOT EXISTS idx_grn_items_sku ON public.goods_receipt_items(sku);

-- ------------------------------------------------------------------------------
-- 5. SUPPLIER INVOICES & PAYMENTS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.supplier_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number TEXT NOT NULL,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    po_id UUID REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    taxable_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (taxable_amount >= 0),
    gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (gst_amount >= 0),
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
    status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED')),
    document_url TEXT,
    verification_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE (vendor_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS idx_supplier_invoices_vendor ON public.supplier_invoices(vendor_id);
CREATE INDEX IF NOT EXISTS idx_supplier_invoices_status ON public.supplier_invoices(status);

CREATE TABLE IF NOT EXISTS public.supplier_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_reference TEXT UNIQUE NOT NULL,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    invoice_id UUID REFERENCES public.supplier_invoices(id) ON DELETE SET NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_method TEXT NOT NULL DEFAULT 'NEFT' CHECK (payment_method IN ('NEFT', 'RTGS', 'IMPS', 'CHEQUE', 'UPI', 'OTHER')),
    transaction_reference TEXT,
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_supplier_payments_vendor ON public.supplier_payments(vendor_id);
CREATE INDEX IF NOT EXISTS idx_supplier_payments_invoice ON public.supplier_payments(invoice_id);

-- ------------------------------------------------------------------------------
-- 6. VENDOR RETURNS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vendor_returns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    return_number TEXT UNIQUE NOT NULL,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    grn_id UUID REFERENCES public.goods_receipts(id) ON DELETE SET NULL,
    po_id UUID REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
    sku TEXT NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    reason TEXT NOT NULL,
    return_date DATE NOT NULL DEFAULT CURRENT_DATE,
    credit_note_reference TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'DISPATCHED', 'ACCEPTED', 'REJECTED')),
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_vendor_returns_vendor ON public.vendor_returns(vendor_id);

-- ------------------------------------------------------------------------------
-- 7. STOCK MOVEMENTS (IMMUTABLE INVENTORY AUDIT LEDGER)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku TEXT NOT NULL,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    movement_type TEXT NOT NULL CHECK (movement_type IN (
        'PURCHASE_RECEIPT', 'SALE_DEDUCTION', 'MANUAL_ADJUSTMENT', 'DAMAGE',
        'RETURN_RESTOCK', 'CYCLE_COUNT', 'REVERSAL'
    )),
    quantity_change INT NOT NULL,
    previous_stock INT NOT NULL DEFAULT 0,
    new_stock INT NOT NULL DEFAULT 0,
    reference_id TEXT,
    reason TEXT,
    notes TEXT,
    staff_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_sku ON public.stock_movements(sku);
CREATE INDEX IF NOT EXISTS idx_stock_movements_type ON public.stock_movements(movement_type);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created ON public.stock_movements(created_at DESC);

-- ------------------------------------------------------------------------------
-- 8. MARKETING: COUPONS, CAMPAIGNS & BANNERS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL,
    description TEXT,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('PERCENTAGE', 'FIXED_AMOUNT')),
    discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value > 0),
    min_order_value NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (min_order_value >= 0),
    max_discount NUMERIC(10, 2),
    usage_limit INT,
    used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    valid_from TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    valid_until TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_coupons_code ON public.coupons(code);
CREATE INDEX IF NOT EXISTS idx_coupons_active ON public.coupons(is_active);

CREATE TABLE IF NOT EXISTS public.campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    start_date DATE NOT NULL,
    end_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_campaigns_slug ON public.campaigns(slug);

CREATE TABLE IF NOT EXISTS public.banners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    image_url TEXT NOT NULL,
    mobile_image_url TEXT,
    alt_text TEXT,
    destination_url TEXT NOT NULL DEFAULT '/',
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    start_date TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    end_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_banners_order ON public.banners(display_order);
CREATE INDEX IF NOT EXISTS idx_banners_active ON public.banners(is_active);

-- ------------------------------------------------------------------------------
-- 9. STORE SETTINGS TABLE (KEY-VALUE WITH AUDITING)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    description TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Seed default operating settings
INSERT INTO public.store_settings (key, value, description)
VALUES
    ('general', '{"storeName": "ATELIER Women", "supportEmail": "concierge@atelierwomen.com", "supportPhone": "+91 22 6900 4800", "currency": "INR", "timezone": "Asia/Kolkata"}'::jsonb, 'General brand and operating settings'),
    ('shipping', '{"freeShippingThreshold": 0, "standardShippingFee": 0, "expressDeliveryDays": 3, "returnWindowDays": 7}'::jsonb, 'Shipping and delivery business rules'),
    ('tax', '{"defaultGstRate": 0.12, "apparelLowThreshold": 1000, "apparelLowGstRate": 0.05, "apparelStandardGstRate": 0.12}'::jsonb, 'GST and tax calculation parameters')
ON CONFLICT (key) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY (RLS) POLICIES FOR ADMIN TABLES
-- ------------------------------------------------------------------------------

-- Enable RLS on all newly created tables
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goods_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goods_receipt_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- Staff Read Access across Operational Tables
CREATE POLICY "vendors_staff_select" ON public.vendors FOR SELECT USING (public.is_staff());
CREATE POLICY "purchase_orders_staff_select" ON public.purchase_orders FOR SELECT USING (public.is_staff());
CREATE POLICY "purchase_order_items_staff_select" ON public.purchase_order_items FOR SELECT USING (public.is_staff());
CREATE POLICY "goods_receipts_staff_select" ON public.goods_receipts FOR SELECT USING (public.is_staff());
CREATE POLICY "goods_receipt_items_staff_select" ON public.goods_receipt_items FOR SELECT USING (public.is_staff());
CREATE POLICY "supplier_invoices_staff_select" ON public.supplier_invoices FOR SELECT USING (public.is_staff());
CREATE POLICY "supplier_payments_staff_select" ON public.supplier_payments FOR SELECT USING (public.is_staff());
CREATE POLICY "vendor_returns_staff_select" ON public.vendor_returns FOR SELECT USING (public.is_staff());
CREATE POLICY "stock_movements_staff_select" ON public.stock_movements FOR SELECT USING (public.is_staff());
CREATE POLICY "coupons_staff_select" ON public.coupons FOR SELECT USING (public.is_staff());
CREATE POLICY "campaigns_staff_select" ON public.campaigns FOR SELECT USING (public.is_staff());
CREATE POLICY "banners_staff_select" ON public.banners FOR SELECT USING (public.is_staff());
CREATE POLICY "store_settings_staff_select" ON public.store_settings FOR SELECT USING (public.is_staff());

-- Public can view active coupons, campaigns, and banners
CREATE POLICY "coupons_public_active_select" ON public.coupons FOR SELECT USING (is_active = TRUE);
CREATE POLICY "campaigns_public_active_select" ON public.campaigns FOR SELECT USING (is_active = TRUE);
CREATE POLICY "banners_public_active_select" ON public.banners FOR SELECT USING (is_active = TRUE);

-- Staff Mutations (Restricted to ProcurementManager, InventoryManager, SuperAdmin, MarketingManager, FinanceManager)
CREATE POLICY "vendors_manage_procurement" ON public.vendors FOR ALL
    USING (public.has_role('ProcurementManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProcurementManager') OR public.is_super_admin());

CREATE POLICY "purchase_orders_manage_procurement" ON public.purchase_orders FOR ALL
    USING (public.has_role('ProcurementManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProcurementManager') OR public.is_super_admin());

CREATE POLICY "purchase_order_items_manage_procurement" ON public.purchase_order_items FOR ALL
    USING (public.has_role('ProcurementManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProcurementManager') OR public.is_super_admin());

CREATE POLICY "goods_receipts_manage_procurement" ON public.goods_receipts FOR ALL
    USING (public.has_role('ProcurementManager') OR public.has_role('InventoryManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProcurementManager') OR public.has_role('InventoryManager') OR public.is_super_admin());

CREATE POLICY "goods_receipt_items_manage_procurement" ON public.goods_receipt_items FOR ALL
    USING (public.has_role('ProcurementManager') OR public.has_role('InventoryManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProcurementManager') OR public.has_role('InventoryManager') OR public.is_super_admin());

CREATE POLICY "supplier_invoices_manage_finance" ON public.supplier_invoices FOR ALL
    USING (public.has_role('FinanceManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('FinanceManager') OR public.is_super_admin());

CREATE POLICY "supplier_payments_manage_finance" ON public.supplier_payments FOR ALL
    USING (public.has_role('FinanceManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('FinanceManager') OR public.is_super_admin());

CREATE POLICY "vendor_returns_manage" ON public.vendor_returns FOR ALL
    USING (public.has_role('ProcurementManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProcurementManager') OR public.is_super_admin());

CREATE POLICY "stock_movements_insert_staff" ON public.stock_movements FOR INSERT
    WITH CHECK (public.has_role('InventoryManager') OR public.has_role('OrderManager') OR public.has_role('ProcurementManager') OR public.is_super_admin());

CREATE POLICY "coupons_manage_marketing" ON public.coupons FOR ALL
    USING (public.has_role('MarketingManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('MarketingManager') OR public.is_super_admin());

CREATE POLICY "campaigns_manage_marketing" ON public.campaigns FOR ALL
    USING (public.has_role('MarketingManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('MarketingManager') OR public.is_super_admin());

CREATE POLICY "banners_manage_marketing" ON public.banners FOR ALL
    USING (public.has_role('MarketingManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('MarketingManager') OR public.is_super_admin());

CREATE POLICY "store_settings_manage_super_admin" ON public.store_settings FOR ALL
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());
