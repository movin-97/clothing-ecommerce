---
name: forms-validation-and-interaction
description: >-
  Standardizes form construction, input validation, Indian regional data formats (PIN codes,
  phone numbers, GSTIN), accessible labeling, and interaction lifecycles across ATELIER Women.
  Use when creating or updating forms for authentication, addresses, profile edits, checkout, or admin CRUD.
---

# Forms, Validation & Interaction Standards — ATELIER Women

This skill governs the architecture, validation patterns, error handling, and accessibility of all form-based interactions. Forms must be resilient, accessible, touch-friendly, and specifically tailored for Indian luxury e-commerce requirements.

---

## 1. Indian E-Commerce Data Standards

All customer forms must support standard Indian regional conventions:

| Data Field | Format Specification | Validation Rule / Regex |
| :--- | :--- | :--- |
| **Mobile Number** | 10-digit standard Indian mobile | `^[6-9]\d{9}$` (strip leading `+91` or `0` before storing) |
| **Postal PIN Code** | 6-digit numeric postal code | `^[1-9][0-9]{5}$` (no leading zero; exactly 6 digits) |
| **State / UT** | Official 28 States & 8 Union Territories | Restricted to enum matching Indian Postal Registry |
| **GSTIN (Admin/B2B)** | 15-character Goods & Services Tax ID | `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$` |
| **PAN (Admin/TDS)** | 10-character Permanent Account Number | `^[A-Z]{5}[0-9]{4}[A-Z]{1}$` |

---

## 2. Validation Lifecycle Protocol

1. **Initial Interaction**: Do not display errors on pristine, untouched inputs.
2. **On Blur (`onBlur`)**: Validate the field when the user leaves the input if it has been touched.
3. **On Change (`onChange`)**: If a field already has an active error, re-validate on keystroke to clear the error immediately once valid.
4. **On Submit (`onSubmit`)**: Validate all fields synchronously before triggering network calls. Focus the first invalid input automatically.
5. **Server Errors**: Map backend/Supabase error codes into specific field errors or top-level form alert banners.

---

## 3. Form Architecture Pattern

Always use controlled components and shared form primitives:

```tsx
import { useState } from 'react';
import { Button, Input, Select } from '@/components/shared';

export function AddressForm({ onSubmit, isSubmitting }: AddressFormProps) {
  const [values, setValues] = useState({ name: '', phone: '', pincode: '', state: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!values.name.trim()) errs.name = 'Full name is required';
    if (!/^[6-9]\d{9}$/.test(values.phone.trim())) errs.phone = 'Enter a valid 10-digit mobile number';
    if (!/^[1-9][0-9]{5}$/.test(values.pincode.trim())) errs.pincode = 'Enter a valid 6-digit PIN code';
    if (!values.state) errs.state = 'Please select your State or Union Territory';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || isSubmitting) return;
    onSubmit(values);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Input
        label="Full Name"
        name="name"
        value={values.name}
        onChange={(e) => setValues({ ...values, name: e.target.value })}
        error={errors.name}
        required
      />
      {/* Additional Inputs */}
      <Button type="submit" loading={isSubmitting}>Save Address</Button>
    </form>
  );
}
```

---

## 4. Accessibility & Interaction Checklist

- [ ] Native `<label>` element associated with input via `htmlFor` and matching `id`.
- [ ] Required fields visibly indicated with an asterisk (`*`) and programmatically with `required` and `aria-required="true"`.
- [ ] Invalid inputs flagged with `aria-invalid="true"` and `aria-describedby="<input-id>-error"`.
- [ ] Error messages have `role="alert"` for instant screen reader notification.
- [ ] Appropriate `inputMode` and `type`:
  - Phone: `type="tel" inputMode="numeric" autoComplete="tel"`
  - PIN: `type="text" inputMode="numeric" maxLength={6} autoComplete="postal-code"`
  - Email: `type="email" inputMode="email" autoComplete="email"`
  - Password: `type="password" autoComplete="current-password"` (or `new-password`)
- [ ] Password visibility toggle button includes descriptive `aria-label` ("Show password" / "Hide password").

---

## 5. Prohibited Practices

- ❌ **NO client-only security assumptions**: Never assume client-side validation is sufficient; privileged endpoints must re-verify all constraints.
- ❌ **NO form clearing on error**: Never clear user inputs when a validation check or network call fails.
- ❌ **NO disabled submit buttons without explanation**: Do not disable the submit button without showing why the form is incomplete; allow clicking submit to highlight the invalid fields.
- ❌ **NO hardcoded select lists**: Always import state and regional lists from shared constants.
