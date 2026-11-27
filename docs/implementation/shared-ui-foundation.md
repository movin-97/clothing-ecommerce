# Shared UI Foundation Specification & Documentation — ATELIER Women

> **Document Type**: Architecture & Design System Reference  
> **Status**: Implemented & Verified (Phase B Quality Gate Passed)  
> **Package / Directory**: `src/components/shared/`  
> **Brand Visual Identity**: ATELIER Women (Ivory `#FBFBF9`, Sand `#F4F1EA`, Charcoal `#141413`, Taupe `#9E8975`, Border `#E8E5DF`)

---

## 1. Overview & Architecture

The shared UI foundation provides modular, accessible, strictly typed React 19 components designed specifically for the ATELIER Women e-commerce platform. All components utilize Tailwind CSS v4 design tokens and semantic HTML elements.

Public import barrel:
```typescript
import {
  Button,
  Input,
  Textarea,
  Select,
  Checkbox,
  Radio,
  Label,
  FormField,
  FormError,
  Spinner,
  Skeleton,
  SkeletonText,
  SkeletonImage,
  SkeletonButton,
  SkeletonCircle,
  EmptyState,
  ErrorState,
  SuccessMessage,
  Modal,
  ConfirmationDialog,
  Breadcrumb,
  Badge,
  Divider,
  toast,
  useToast,
  Toaster,
} from '@/components/shared';
```

---

## 2. Form Components

### 2.1 `Button`
- **Location**: `src/components/shared/forms/Button.tsx`
- **Variants**:
  - `primary`: Solid charcoal (`#141413`) with ivory text (`#FBFBF9`).
  - `secondary`: Warm sand (`#F4F1EA`) with charcoal text and border (`#E8E5DF`).
  - `outline`: Transparent background with crisp 1px charcoal border and hover fill.
  - `ghost`: Transparent background with soft sand hover highlight.
  - `destructive`: Deep crimson (`#991B1B`) with white text and active state darkening.
- **Sizes**:
  - `sm`: Height 32px (`h-8`), padding `px-3`, uppercase text `10px`, tracking `0.16em`.
  - `md`: Height 40px (`h-10`), padding `px-5`, uppercase text `12px`, tracking `0.18em`.
  - `lg`: Height 48px (`h-12`), padding `px-7`, uppercase text `12-14px`, tracking `0.2em`.
- **Props**:
  - `variant?: ButtonVariant` (default: `'primary'`)
  - `size?: ButtonSize` (default: `'md'`)
  - `isLoading?: boolean` (disables button, sets `aria-busy="true"`, renders `<Spinner />`)
  - `loadingText?: string` (optional label shown during loading)
  - `leftIcon?: React.ReactNode`
  - `rightIcon?: React.ReactNode`
  - `fullWidth?: boolean`
  - Standard `React.ButtonHTMLAttributes<HTMLButtonElement>`
- **Accessibility**:
  - `focus-visible:ring-1 focus-visible:ring-[#141413] focus-visible:ring-offset-2`
  - `disabled` attribute synced with `isLoading`
  - Default `type="button"` preventing accidental form submissions.

### 2.2 `Input`
- **Location**: `src/components/shared/forms/Input.tsx`
- **Props**:
  - `label?: string` (renders attached `<Label />`)
  - `helperText?: string`
  - `error?: string` (renders attached `<FormError />` with `role="alert"`)
  - `leftIcon?: React.ReactNode` (e.g. search icon)
  - `rightIcon?: React.ReactNode`
  - `required?: boolean`
  - `optional?: boolean`
  - Standard `React.InputHTMLAttributes<HTMLInputElement>`
- **Accessibility**:
  - Automatic `useId()` binding between label, input, error, and helper texts.
  - `aria-invalid` set when `error` is truthy.
  - `aria-describedby` dynamically references helper and error elements.

### 2.3 `Textarea`
- **Location**: `src/components/shared/forms/Textarea.tsx`
- **Props**:
  - `label?: string`
  - `helperText?: string`
  - `error?: string`
  - `rows?: number` (default: 4)
  - Standard `React.TextareaHTMLAttributes<HTMLTextAreaElement>`

### 2.4 `Select`
- **Location**: `src/components/shared/forms/Select.tsx`
- **Props**:
  - `options?: Array<{ value: string; label: string; disabled?: boolean }>`
  - `placeholder?: string`
  - `label?: string`
  - `helperText?: string`
  - `error?: string`
  - Standard `React.SelectHTMLAttributes<HTMLSelectElement>`
- **Design & A11y**:
  - Native accessible `<select>` with custom SVG `ChevronDown` indicator.

### 2.5 `Checkbox` & `Radio`
- **Locations**:
  - `src/components/shared/forms/Checkbox.tsx`
  - `src/components/shared/forms/Radio.tsx`
- **Design & A11y**:
  - Semantic `<input type="checkbox">` and `<input type="radio">` with screen-reader accessible styling (`sr-only`) and custom luxury visual check/dot indicator.
  - Label and helper text support with click-through label association.

### 2.6 `Label`, `FormField`, `FormError`
- **Locations**:
  - `src/components/shared/forms/Label.tsx`: Upper-cased tracked typography, required indicator (`*` with `aria-hidden="true"` and `<span className="sr-only">(required)</span>`).
  - `src/components/shared/forms/FormError.tsx`: Inline error message with `role="alert"` and `aria-live="polite"`.
  - `src/components/shared/forms/FormField.tsx`: Reusable layout container for custom form controls.

---

## 3. Feedback & Notification Components

### 3.1 `Spinner`
- **Location**: `src/components/shared/feedback/Spinner.tsx`
- **Sizes**: `xs`, `sm`, `md`, `lg`
- **Variants**: `charcoal`, `taupe`, `white`, `current`
- **A11y**: Semantic SVG with `role="status"` and accessible `<span className="sr-only">Loading...</span>`.

### 3.2 `Skeleton` Primitives
- **Location**: `src/components/shared/feedback/Skeleton.tsx`
- **Primitives**:
  - `<Skeleton />`: Base pulsing container (`bg-[#EAE5D9] animate-pulse`).
  - `<SkeletonText lines={3} gap="sm" lastLineWidth="70%" />`: Multi-line text placeholder.
  - `<SkeletonImage aspectRatio="portrait" />`: Card/product placeholder matching editorial aspect ratios (`portrait`, `square`, `video`, `banner`).
  - `<SkeletonButton size="md" fullWidth />`: Action button placeholder.
  - `<SkeletonCircle size="lg" />`: Round swatch / avatar placeholder.
- **Reduced Motion**: Respects `prefers-reduced-motion` configured in `globals.css`.

### 3.3 `EmptyState`
- **Location**: `src/components/shared/feedback/EmptyState.tsx`
- **Features**: Editorial icon container, serif headline, descriptive subtitle, primary and secondary call-to-action buttons.

### 3.4 `ErrorState`
- **Location**: `src/components/shared/feedback/ErrorState.tsx`
- **Features**: Accessible `role="alert"`, friendly human-readable error messaging (never raw backend dumps), optional retry button with loading state, secondary support action.

### 3.5 `SuccessMessage`
- **Location**: `src/components/shared/feedback/SuccessMessage.tsx`
- **Features**: Soft emerald accent (`#ECFDF5` / `#065F46`), accessible `role="status"` and `aria-live="polite"`, optional dismiss action.

### 3.6 Toast Notification System
- **Locations**:
  - `src/components/shared/feedback/Toast.tsx`
  - `src/components/shared/feedback/Toaster.tsx`
  - `src/components/shared/feedback/useToast.ts`
- **Usage**:
  ```typescript
  import { toast } from '@/components/shared';

  toast.success('Silhouette added to bag', {
    description: 'Pure Silk Crepe Dress (Size M).',
  });
  toast.error('Payment expired', {
    description: 'Checkout reservation window timed out.',
  });
  toast.warning('Low stock warning');
  toast.info('Lookbook updated');
  ```
- **Capabilities**:
  - Stackable up to 5 concurrent toasts.
  - Configurable duration (default 4500ms).
  - Pauses timeout on hover (`onMouseEnter` / `onMouseLeave`).
  - Manual dismissal via close button.
  - Fully accessible with `role="status"` or `role="alert"`.
  - Zero external npm packages required.

---

## 4. Layout & Interaction Components

### 4.1 `Modal`
- **Location**: `src/components/shared/layout/Modal.tsx`
- **Capabilities**:
  - React Portal mounting directly into `document.body` via `useSyncExternalStore` for SSR safety.
  - **Focus Trapping**: Tab and Shift+Tab cycle exclusively through focusable elements inside the dialog.
  - **Focus Restoration**: Automatically restores focus to the invoking trigger button upon modal dismissal.
  - **Body Scroll Locking**: Prevents background scroll while open; restores original scroll style on unmount.
  - **Keyboard Dismissal**: Pressing `Escape` invokes `onClose` unless `preventClose={true}`.
  - **Backdrop Interaction**: Clicking the darkened backdrop dismisses unless `preventClose={true}`.
  - **ARIA Attributes**: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`.
- **Sizes**: `sm` (max-w-sm), `md` (max-w-md), `lg` (max-w-lg), `xl` (max-w-2xl), `full` (max-w-5xl).

### 4.2 `ConfirmationDialog`
- **Location**: `src/components/shared/layout/ConfirmationDialog.tsx`
- **Props**:
  - `isOpen: boolean`
  - `onClose: () => void`
  - `onConfirm: () => void | Promise<void>`
  - `title: string`
  - `description: React.ReactNode`
  - `confirmText?: string` (default: "Confirm")
  - `cancelText?: string` (default: "Cancel")
  - `variant?: 'primary' | 'destructive'`
  - `isLoading?: boolean`

### 4.3 `Breadcrumb`
- **Location**: `src/components/shared/layout/Breadcrumb.tsx`
- **Props**:
  - `items: Array<{ label: string; href?: string }>`
  - `separator?: React.ReactNode` (defaults to `<ChevronRight />`)
- **A11y**: Semantic `<nav aria-label="Breadcrumb">`, `<ol>`, last item assigned `aria-current="page"`.

### 4.4 `Badge`
- **Location**: `src/components/shared/layout/Badge.tsx`
- **Variants**: `default`, `secondary`, `accent`, `success`, `warning`, `destructive`, `outline`.
- **Sizes**: `sm`, `md`.

### 4.5 `Divider`
- **Location**: `src/components/shared/layout/Divider.tsx`
- **Orientation**: `horizontal` | `vertical`.
- **Props**: `label?: React.ReactNode` (center divider label with subtle tracked styling).

---

## 5. Quality Gate & Verification Results

| Verification Check | Target / Spec | Actual Result | Status |
|-------------------|---------------|---------------|--------|
| TypeScript Typecheck | `tsc --noEmit` | Clean exit code `0` | ✅ PASSED |
| ESLint Rules | `eslint .` | Clean exit code `0` | ✅ PASSED |
| Next.js Production Build | `next build --webpack` | Static pages generated `(5/5)` | ✅ PASSED |
| Desktop Viewport (1440px) | Full showcase render | Captured in `phase-b-showcase-desktop-1440.png` | ✅ PASSED |
| Mobile Viewport (375px) | Responsive wrap & touch sizes | Captured in `phase-b-showcase-mobile-375.png` | ✅ PASSED |
| Toast Notification | Interactive DOM injection & timer | Captured in `phase-b-toast-interaction.png` | ✅ PASSED |
| Modal Dialog | Portal, focus trap, ESC dismissal | Captured in `phase-b-modal-opened.png` | ✅ PASSED |
| Focus Restoration | Restore focus to trigger on close | Verified via CDP script | ✅ PASSED |
| Scroll Locking | `body.style.overflow = 'hidden'` | Verified via CDP script | ✅ PASSED |
