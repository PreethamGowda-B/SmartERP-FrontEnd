# Contributing to SmartERP Frontend

Thank you for your interest in contributing to SmartERP Frontend. This document outlines the standards, branch conventions, and testing requirements to ensure high software quality across our codebase.

---

## 1. Code of Conduct

All contributors are expected to uphold a professional, respectful, and collaborative environment. Treat team members, reviewers, and users with courtesy.

---

## 2. Branching & Git Workflow

- **`main`**: Production branch. Deployments to Vercel production are automatically triggered from `main`.
- **Feature branches**: Create focused branches from `main` or a maintainer-designated stabilization branch:
  - `feat/<feature-name>` for new capabilities
  - `fix/<bug-description>` for bug repairs
  - `chore/<task-name>` for dependencies and maintenance
  - `docs/<doc-name>` for documentation updates

### Commit Guidelines
We follow [Conventional Commits](https://www.conventionalcommits.org/):
```
<type>(<scope>): <short description>

[optional body]

[optional footer]
```
Examples:
- `feat(owner): add responsive export modal for GST invoices`
- `fix(auth): prevent stale refresh token from invalidating active session`
- `test(ai): add unit test for citation verification`

---

## 3. Local Development Setup

### Prerequisites
- **Node.js**: 22.18+ or 24, with built-in TypeScript type stripping for the test runner.
- **Package manager**: npm; use the checked-in npm lockfile.
- **Backend API**: Run the [companion backend](https://github.com/PreethamGowda-B/SmartERP-BackendEnd) on a loopback address with isolated development data. Never use the live API as a staging environment.

### Installation & Run
```bash
# Clone repository
git clone https://github.com/PreethamGowda-B/SmartERP-FrontEnd.git
cd SmartERP-FrontEnd

# Install dependencies
npm ci --legacy-peer-deps
```

Create `.env.local` manually in the repository root:

```dotenv
NEXT_PUBLIC_APP_ENV=development
NEXT_PUBLIC_API_URL=http://localhost:4000
```

Use the actual local API port and allow the local frontend origin in the backend's configuration. See [frontend environment configuration](docs/FRONTEND_ENVIRONMENT_CONFIGURATION.md) for staging and production rules.

```bash
npm run dev
```

---

## 4. Code Standards & Architecture Guidelines

1. **Next.js App Router Conventions:**
   - Place portal routes under their respective subdirectories: `app/owner/`, `app/employee/`, `app/hr/`, `app/customer/`, `app/superadmin/`.
   - Prefer React Server Components (RSC) where applicable; mark interactive client components with `'use client'`.
2. **Honest Frontend Contracts:**
   - Never fabricate optimistic states for operations that require database persistence (e.g., invoice generation, job status updates, attendance clock-in). Always wait for server confirmation.
   - Gracefully display empty, loading, and error states using shared design components.
3. **Responsive Design:**
   - All modal dialogs, data tables, and input forms must scale smoothly across Desktop (`>= 1280px`), Laptop (`1024px`), Tablet (`768px`), and Mobile (`320px–390px`).
   - Use Tailwind CSS utility classes and `tailwind-merge` (`cn()`) for styling.
4. **No Secrets in Client Bundles:**
   - Never prefix private secrets with `NEXT_PUBLIC_`.
   - Never hardcode API keys, passwords, or company credentials.

---

## 5. Verification & Testing

Before submitting a pull request, run the relevant checks locally. First clone the companion backend to the sibling directory `../SmartERP-BackendEnd` if it is not there already: the full CNC warranty contract test reads a backend route from that location. Keep both checkouts at compatible revisions and use the loopback development environment for the build.

```bash
# 1. Run the default unit and source-contract test suite
npm test

# 2. Run TypeScript type checks and linting
npm run typecheck
npm run lint

# 3. Verify production build
npm run build
```

Report the exact checks run and any blockers in the pull request. The default suite does not establish authenticated production acceptance; use the [isolated browser verification runbooks](docs/operations/PREMIUM_PORTAL_UI.md) where relevant. A passing build and TypeScript check are release gates, not proof that all integrations are configured or working in production.
