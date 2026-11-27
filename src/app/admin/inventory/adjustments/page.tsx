// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Inventory Adjustments Redirect (/admin/inventory/adjustments)
// Standalone adjustments table consolidated into Stock Overview (/admin/inventory).
// Stock adjustments are initiated directly per SKU from Stock Overview.
// ==============================================================================

import { redirect } from 'next/navigation';

export default function AdminInventoryAdjustmentsPage() {
  redirect('/admin/inventory');
}
