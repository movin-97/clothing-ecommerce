import {
  LayoutDashboard,
  Shirt,
  Boxes,
  Truck,
  ShoppingCart,
  Users,
  CreditCard,
  RotateCcw,
  Sparkles,
  BarChart3,
  Settings,
  Tag,
  FolderTree,
  Sliders,
  History,
  AlertTriangle,
  Receipt,
  FileText,
  BadgeDollarSign,
  PackageX,
  FileSpreadsheet,
  ArrowLeftRight,
  Gift,
  Megaphone,
  Image as ImageIcon,
  DollarSign,
  PieChart,
  UserCheck,
  ShieldCheck,
  ScrollText,
  BookOpen,
} from 'lucide-react';
import type { Permission, StaffRole } from '@/types';

export interface AdminNavItem {
  title: string;
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  badge?: string;
}

export interface AdminNavGroup {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  items: AdminNavItem[];
}

export const ADMIN_NAVIGATION: AdminNavGroup[] = [
  {
    id: 'overview',
    title: 'Overview',
    icon: LayoutDashboard,
    permission: 'DASHBOARD_VIEW',
    items: [
      { title: 'Dashboard', href: '/admin', icon: LayoutDashboard, permission: 'DASHBOARD_VIEW' },
    ],
  },
  {
    id: 'catalog',
    title: 'Catalog',
    icon: Shirt,
    permission: 'PRODUCT_VIEW',
    items: [
      { title: 'Products', href: '/admin/products', icon: Shirt, permission: 'PRODUCT_VIEW' },
      { title: 'Categories', href: '/admin/categories', icon: Tag, permission: 'CATEGORY_MANAGE' },
      { title: 'Varieties', href: '/admin/varieties', icon: Sliders, permission: 'CATEGORY_MANAGE' },
      { title: 'Collections', href: '/admin/collections', icon: FolderTree, permission: 'COLLECTION_MANAGE' },
      { title: 'Reviews Management', href: '/admin/reviews', icon: Sparkles, permission: 'REVIEW_VIEW' },
    ],
  },
  {
    id: 'inventory',
    title: 'Stock Management',
    icon: Boxes,
    permission: 'INVENTORY_VIEW',
    items: [
      { title: 'Stock Overview', href: '/admin/inventory', icon: Boxes, permission: 'INVENTORY_VIEW' },
      { title: 'Stock History', href: '/admin/inventory/movements', icon: History, permission: 'INVENTORY_VIEW' },
      { title: 'Low Stock Alerts', href: '/admin/inventory/low-stock', icon: AlertTriangle, permission: 'INVENTORY_VIEW' },
    ],
  },
  {
    id: 'procurement',
    title: 'Vendors & Purchasing',
    icon: Truck,
    permission: 'PROCUREMENT_VIEW',
    items: [
      { title: 'Vendors', href: '/admin/procurement/vendors', icon: Truck, permission: 'PROCUREMENT_VIEW' },
      { title: 'Purchase Orders', href: '/admin/procurement/purchase-orders', icon: FileText, permission: 'PROCUREMENT_VIEW' },
      { title: 'Receive Inventory (GRN)', href: '/admin/procurement/goods-receipts', icon: Receipt, permission: 'PROCUREMENT_RECEIVE' },
      { title: 'Supplier Invoices', href: '/admin/supplier-invoices', icon: FileSpreadsheet, permission: 'PROCUREMENT_VIEW' },
      { title: 'Supplier Payments', href: '/admin/supplier-payments', icon: BadgeDollarSign, permission: 'SUPPLIER_PAYMENT_RECORD' },
      { title: 'Vendor Returns', href: '/admin/vendor-returns', icon: PackageX, permission: 'PROCUREMENT_VIEW' },
      { title: 'Procurement Reports', href: '/admin/procurement/reports', icon: BarChart3, permission: 'REPORT_VIEW' },
    ],
  },
  {
    id: 'sales',
    title: 'Sales & Orders',
    icon: ShoppingCart,
    permission: 'ORDER_VIEW',
    items: [
      { title: 'Orders', href: '/admin/orders', icon: ShoppingCart, permission: 'ORDER_VIEW' },
    ],
  },
  {
    id: 'customers',
    title: 'Customers',
    icon: Users,
    permission: 'CUSTOMER_VIEW',
    items: [
      { title: 'Customer Directory', href: '/admin/customers', icon: Users, permission: 'CUSTOMER_VIEW' },
    ],
  },
  {
    id: 'finance',
    title: 'Finance & Payments',
    icon: CreditCard,
    permission: 'PAYMENT_VIEW',
    items: [
      { title: 'Payments Ledger', href: '/admin/payments', icon: CreditCard, permission: 'PAYMENT_VIEW' },
      { title: 'Customer Refunds', href: '/admin/refunds', icon: DollarSign, permission: 'PAYMENT_REFUND_EXECUTE' },
    ],
  },
  {
    id: 'returns',
    title: 'Returns & Exchanges',
    icon: RotateCcw,
    permission: 'RETURN_VIEW',
    items: [
      { title: 'Return Requests', href: '/admin/returns', icon: RotateCcw, permission: 'RETURN_VIEW' },
      { title: 'Size Exchanges', href: '/admin/exchanges', icon: ArrowLeftRight, permission: 'EXCHANGE_MANAGE' },
    ],
  },
  {
    id: 'marketing',
    title: 'Marketing & Promos',
    icon: Sparkles,
    permission: 'MARKETING_MANAGE',
    items: [
      { title: 'Marketing Hub', href: '/admin/marketing', icon: Sparkles, permission: 'MARKETING_MANAGE' },
      { title: 'Discount Vouchers', href: '/admin/marketing/coupons', icon: Gift, permission: 'COUPON_VIEW' },
      { title: 'Sales Campaigns', href: '/admin/marketing/campaigns', icon: Megaphone, permission: 'MARKETING_MANAGE' },
      { title: 'Storefront Banners', href: '/admin/marketing/banners', icon: ImageIcon, permission: 'MARKETING_MANAGE' },
      { title: 'Content Pages', href: '/admin/cms', icon: BookOpen, permission: 'CMS_EDIT' },
    ],
  },
  {
    id: 'reports',
    title: 'Reports & Analytics',
    icon: BarChart3,
    permission: 'REPORT_VIEW',
    items: [
      { title: 'Analytics Hub', href: '/admin/reports', icon: BarChart3, permission: 'REPORT_VIEW' },
      { title: 'Sales Analytics', href: '/admin/reports/sales', icon: DollarSign, permission: 'REPORT_VIEW' },
      { title: 'Order Trends', href: '/admin/reports/orders', icon: PieChart, permission: 'REPORT_VIEW' },
      { title: 'Product Performance', href: '/admin/reports/products', icon: Shirt, permission: 'REPORT_VIEW' },
      { title: 'Inventory Analytics', href: '/admin/reports/inventory', icon: Boxes, permission: 'REPORT_VIEW' },
      { title: 'Customer Insights', href: '/admin/reports/customers', icon: Users, permission: 'REPORT_VIEW' },
      { title: 'Financial P&L', href: '/admin/reports/finance', icon: CreditCard, permission: 'FINANCE_REPORT_VIEW' },
      { title: 'Procurement Summary', href: '/admin/reports/procurement', icon: Truck, permission: 'REPORT_VIEW' },
    ],
  },
  {
    id: 'administration',
    title: 'Settings & Administration',
    icon: Settings,
    permission: 'STORE_SETTINGS_VIEW',
    items: [
      { title: 'General Store Settings', href: '/admin/settings/general', icon: Settings, permission: 'STORE_SETTINGS_VIEW' },
      { title: 'GST & Tax Settings', href: '/admin/settings/tax', icon: Receipt, permission: 'STORE_SETTINGS_VIEW' },
      { title: 'Shipping Rules', href: '/admin/settings/shipping', icon: Truck, permission: 'STORE_SETTINGS_VIEW' },
      { title: 'Staff Team', href: '/admin/staff', icon: UserCheck, permission: 'STAFF_VIEW' },
      { title: 'Staff Roles & Access', href: '/admin/roles', icon: ShieldCheck, permission: 'ROLE_MANAGE' },
      { title: 'Audit Logs', href: '/admin/audit-logs', icon: ScrollText, permission: 'AUDIT_LOG_VIEW' },
    ],
  },
];
