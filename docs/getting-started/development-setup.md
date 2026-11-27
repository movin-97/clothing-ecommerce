# Local Development Setup & Developer Onboarding

> **Target Platform**: Direct-to-Consumer Fashion E-Commerce Platform  
> **Package Manager**: pnpm `v11.21.0` with Turborepo `v2.4.4`  
> **Node Engine**: `>=22.0.0 <=24.x` (Local environment: Node `v24.19.0`)  

---

## 1. System Prerequisites

Before setting up the repository, verify that your local development workstation has the following toolchains installed:

1. **Node.js**: `v22.x` (Active LTS) or `v24.x` (Current). Verify via `node -v`.
2. **pnpm**: `v11.21.0` or higher. Install globally via `npm i -g pnpm@11.21.0`. Verify via `pnpm -v`.
3. **Java Runtime Environment (JRE 17+)**: Required for running the local Firebase Emulator Suite (Firestore, Auth, Storage). Verify via `java -version`.
4. **Firebase CLI**: `v13.31.0` or higher. Install globally via `npm i -g firebase-tools`. Verify via `firebase --version`.
5. **Git**: Version `2.40+`.

---

## 2. Initial Repository Setup

```bash
# 1. Clone repository
git clone https://github.com/enterprise-fashion/clothing-ecommerce.git
cd clothing-ecommerce

# 2. Install dependencies across all monorepo workspaces (apps, packages, functions)
pnpm install

# 3. Create local environment configuration from template
cp .env.example .env.local
```

---

## 3. Starting the Local Firebase Emulator Suite

The platform utilizes the official Firebase Emulator Suite to enable **100% offline development** without requiring live cloud credentials or incurring billing costs:

```bash
# Starts Firestore (8080), Auth (9099), Functions (5001), Storage (9199), and Emulator UI (4000)
pnpm emulators:start
```

- **Firestore Emulator**: `localhost:8080`
- **Auth Emulator**: `localhost:9099`
- **Storage Emulator**: `localhost:9199`
- **Functions Emulator**: `localhost:5001`
- **Emulator Management Console**: `http://localhost:4000`

---

## 4. Starting the Web Applications

In a separate terminal window, launch the Turborepo development pipeline:

```bash
# Launches both Storefront (port 3000) and Admin Dashboard (port 3001) concurrently
pnpm dev
```

- **Customer Storefront**: `http://localhost:3000`
- **Admin Dashboard**: `http://localhost:3001`

---

## 5. Build, Lint & Test Commands

```bash
# Run strict TypeScript compilation across all packages and apps
pnpm typecheck

# Run ESLint across all workspaces
pnpm lint

# Check code formatting with Prettier
pnpm format:check

# Auto-format all code (TypeScript, JSON, CSS, Markdown)
pnpm format

# Run Vitest unit tests in watch mode
pnpm test

# Run tests against active Firebase Emulators
pnpm emulators:exec "pnpm test"

# Clean build artifacts and caches
pnpm clean
```
