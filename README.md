<p align="center">
  <img src="app/icon.png" alt="Prozync logo" width="200" />
</p>

# SmartERP — Frontend

**Multi-tenant ERP web application for service, crew management and manufacturing businesses.**

[Live application](https://www.prozync.in/) · [Sign in](https://www.prozync.in/auth/login) · [Backend repository](https://github.com/PreethamGowda-B/SmartERP-BackendEnd) · [Product demo video](public/videos/product-demo.mp4)

![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs) ![React 18](https://img.shields.io/badge/React-18-149eca?logo=react) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript) ![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss)

## Overview

SmartERP brings operational jobs, workforce management, customer collaboration, inventory and financial workflows into one system. This repository contains the Next.js application, organized around five role-specific portals. The companion Node.js/Express backend owns business logic, persistence, authentication, authorization and tenant isolation; the frontend is responsible for presenting that data and submitting user actions through authenticated APIs.

The application is publicly deployed. Protected portal operations require authorized accounts, the corresponding backend services and applicable configuration. A route or UI component in this repository does not by itself establish production readiness.

## Portals and implemented interfaces

| Portal | Route | Representative workflows |
| --- | --- | --- |
| Company owner | [`/owner`](app/owner) | Business action center, customers, quotations, jobs, procurement and materials, production, financial reporting, invoices, collections and job profitability |
| HR | [`/hr`](app/hr) | Employee records, attendance, leave, payroll, recruitment, tasks and training |
| Employee | [`/employee`](app/employee) | Assigned jobs, time tracking, material requests, production, messages, payroll and personal settings |
| Customer | [`/customer`](app/customer) | Service and manufacturing requests, job and machine tracking, invoice details, documents and notifications |
| Super admin | [`/superadmin`](app/superadmin) | Company and user management, subscription administration, platform analytics, health and AI operations |

Public landing, pricing and account entry points live alongside the role portals. The frontend also retains compatibility redirects for older routes. Feature visibility and availability depend on authentication, permissions, tenant configuration and subscription state.

## Architecture

```mermaid
flowchart TD
    Browser["Browser / mobile viewport"] --> Routing["Next.js App Router and host routing"]
    Routing --> Shell["Role-specific pages and shared portal UI"]
    Shell --> Providers["Auth, job, limits, subscription and notification contexts"]
    Shell --> Customer["Customer auth context and Axios client"]
    Providers --> API["Shared API client and refresh coordination"]
    API --> Backend["SmartERP REST API — Express"]
    Customer --> Backend
    Backend --> Data["Backend-mediated tenant data and business services"]
    Backend --> Events["Credentialed notification event stream"]
    Events --> Providers
    Firebase["Configured Firebase Web Push"] --> Worker["Dedicated messaging service worker"]
    Worker --> Browser
```

- The App Router places portal entry points under `app/`. `middleware.ts` handles host-based routing, compatibility redirects and platform entry points. It is not a replacement for server-side authorization.
- React Context providers in [`contexts/`](contexts) manage authenticated UI state, jobs, notifications, clock-in gating and subscription/plan limits. The root layout wires shared providers, theme, global command interface and loading/error feedback.
- [`components/`](components) and [`app/portal-workspace.css`](app/portal-workspace.css) implement a shared responsive visual system. Radix components, Tailwind CSS, Lucide icons, Recharts and Leaflet support dialogs, tables, graphs and location-aware screens. The portal artwork and transitions respect reduced-motion preferences.
- [`lib/apiClient.ts`](lib/apiClient.ts) centralizes API requests, credential handling, refresh coordination and network error reporting. [`lib/customerApi.ts`](lib/customerApi.ts) supplies the separate credentialed customer client, including CSRF handling.
- [`lib/ai-session-request.mjs`](lib/ai-session-request.mjs) sends the assistant a request with portal/module/page context and conversation history. Proposed actions use a separate approval-token confirmation request. The backend must enforce role, tenant and tool permissions; the UI does not independently execute privileged changes.
- In-app notifications consume a credentialed server-sent events stream. Browser push is an additional opt-in channel with a dedicated service worker and account binding, and requires Firebase and matching backend configuration. See the [notification runbook](docs/operations/BROWSER_PUSH_NOTIFICATIONS.md).

## Technology stack

| Area | Implementation |
| --- | --- |
| Framework and language | Next.js 16 App Router, React 18, TypeScript 5 |
| Design system | Tailwind CSS 4, Radix UI, Lucide React, Framer Motion, Geist |
| Data and requests | Fetch, Axios, React Context, server-sent events |
| Forms | React Hook Form; application-level input handling |
| Visualization and exports | Recharts, Leaflet/React-Leaflet, jsPDF, write-excel-file |
| Hosting and integrations | Vercel, Firebase Cloud Messaging, Razorpay checkout integration, Sentry, Vercel Analytics |
| Verification | Node.js built-in test runner, TypeScript, ESLint, GitHub Actions and CodeQL |

Dependency ranges and lockfile are the source of truth: [`package.json`](package.json) and [`package-lock.json`](package-lock.json).

## Authentication and security boundaries

```mermaid
flowchart TD
    SignIn["Portal sign-in"] --> Auth["Backend authentication"]
    Auth --> Session["HttpOnly session cookies and access token in memory"]
    Session --> Request["Credentialed API requests"]
    Request --> Check["Backend authorization and tenant checks"]
    Check --> Result["Authorized response or denial"]
    Request -->|Expired access credential| Refresh["Portal-scoped refresh coordination"]
    Refresh -->|Success| Request
    Refresh -->|Rejected| SignIn
    Refresh -->|Network unavailable| Wait["Show retry / connectivity state"]
```

- The main client maintains a volatile access/refresh-token store, sends credentialed requests and purges legacy stored credentials during token setup. Refresh coordination uses separate portal namespaces and Web Locks where available to reduce concurrent refresh races. The customer client refreshes its cookie-based session separately.
- Customer write requests include the CSRF token when available. Selected invoice/payment flows use operation-level idempotency handling to reduce duplicate submissions; the backend verifies the resulting operation.
- Frontend role-specific navigation and plan controls improve the user experience, but are not authoritative access controls. The backend must revalidate session, role, tenant membership and record access on every protected operation.
- [`next.config.mjs`](next.config.mjs) defines browser security headers. Credentials, database URLs, signing keys and service-account secrets belong on the backend, never in frontend source or public build variables.
- A transient timeout, offline condition or server failure is not proof of an invalid session. UI/network recovery should avoid destructive retries; consult the [CORS and authentication guide](docs/operations/CORS_AND_AUTH_SETUP.md) and [redirect-loop notes](docs/operations/REDIRECT_LOOP_FIX.md).

Security disclosure guidance is in [SECURITY.md](SECURITY.md). This documentation describes implemented controls; it does not constitute an independent security certification or a guarantee of tenant isolation in a particular deployment.

## API integration

Representative paths used by this application are shown below. These are relative to the configured API origin; requests to protected resources require the appropriate authenticated portal session.

| API path | Frontend use |
| --- | --- |
| `GET /api/auth/me` | Restore or synchronize staff account profile |
| `POST /api/auth/refresh` | Refresh staff/admin session credentials |
| `GET /api/customer/auth/csrf` | Obtain customer CSRF token |
| `POST /api/customer/auth/refresh` | Refresh customer session |
| `GET /api/notifications` | Load notifications |
| `GET /api/notifications/sse` | Credentialed live notification stream |
| `POST /api/ai/agent` | Submit context-aware assistant request |
| `POST /api/ai/confirm-action` | Explicitly confirm an approved AI action |

See the [backend repository](https://github.com/PreethamGowda-B/SmartERP-BackendEnd) for full endpoint contracts, database setup, PostgreSQL migration procedures and backend integrations. The frontend does not contain database migrations and does not connect directly to PostgreSQL.

## Repository structure

```text
SmartERP-FrontEnd/
├── app/                  # Public pages, auth pages, five portal route trees
│   ├── auth/
│   ├── owner/
│   ├── hr/
│   ├── employee/
│   ├── customer/
│   └── superadmin/
├── components/           # Shared UI, admin, operational and AI components
├── contexts/             # Session, workflow and notification providers
├── hooks/                # SSE, messaging, location and interaction hooks
├── lib/                  # Auth, API adapters, exports and business UI utilities
├── services/             # AI and security API integrations
├── public/               # Static assets, manifest and service workers
├── tests/                # Node.js test suite
├── __tests__/            # Additional test files outside npm test glob
├── scripts/              # Disposable browser verification scripts
├── docs/                 # Architecture notes and operational runbooks
├── .github/workflows/    # CI and CodeQL
├── middleware.ts
├── next.config.mjs
└── package.json
```

## Local development

Use Node.js 22.18+ or 24 and npm. The test suite includes a direct TypeScript import, so use a Node release with built-in type stripping. Start the backend locally using its own setup instructions and an isolated development database; do not point a development frontend at the live API.

```bash
git clone https://github.com/PreethamGowda-B/SmartERP-FrontEnd.git
cd SmartERP-FrontEnd
npm ci --legacy-peer-deps
```

The repository includes `.npmrc` with legacy peer resolution and an npm lockfile. Create a root `.env.local` manually (there is no tracked `.env.example`):

```dotenv
NEXT_PUBLIC_APP_ENV=development
NEXT_PUBLIC_API_URL=http://localhost:4000
```

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The backend origin must match the port configured for the local API; configure the backend to permit the local frontend origin. Seed your isolated database using backend documentation and use authorized test identities to exercise protected screens.

### Environment configuration

The build requires the two variables above. [`lib/api-environment.mjs`](lib/api-environment.mjs) validates the origin at startup/build time; it does not fall back to a production API.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_ENV` | Required: `development`, `staging` or `production` |
| `NEXT_PUBLIC_API_URL` | Required: API origin only; no credentials, path, query or fragment |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public checkout key identifier when the integration is configured |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`, `NEXT_PUBLIC_VAPID_KEY` | Public Firebase web configuration and Web Push key; optional for basic UI use, required as applicable for push |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_DSN` | Optional client/server error-reporting configuration |

Development permits loopback API origins only. Staging requires an HTTPS staging origin and rejects known production hosts; production requires an explicit HTTPS remote origin. Configure each deployment independently. `NEXT_PUBLIC_*` variables are visible in browser bundles and are not secret storage.

Source of truth: [frontend environment configuration](docs/FRONTEND_ENVIRONMENT_CONFIGURATION.md).

## Testing and build

The CNC warranty contract test reads the companion backend route file from a sibling checkout named `SmartERP-BackendEnd`. If you have not already cloned the backend into that exact sibling directory, run this from the frontend root:

```bash
git clone https://github.com/PreethamGowda-B/SmartERP-BackendEnd.git ../SmartERP-BackendEnd
```

| Command | Purpose |
| --- | --- |
| `npm test` | Run `tests/*.test.mjs` and `tests/*.test.js` using Node.js test runner |
| `npm run test:subscription` | Run focused subscription-plan-default tests |
| `npm run typecheck` | TypeScript checks |
| `npm run lint` | ESLint source checks |
| `npm run build` | Compile the Next.js application |
| `npm start` | Serve completed production-mode build |

For local verification, retain the loopback development environment when running `npm run build`. Available tests cover session restoration and refresh races, API environment selection, offline/error behavior, payment contracts, notification deduplication and browser push bindings, portal routing, responsive layouts and selected workflow contracts. They include static contract checks and unit-style tests, not full authenticated production acceptance.

For disposable browser checks, follow the [portal visualization guide](docs/operations/PREMIUM_PORTAL_UI.md) and [browser push runbook](docs/operations/BROWSER_PUSH_NOTIFICATIONS.md). Both describe isolated fixtures. Simulated push delivery does not establish functioning external Firebase delivery.

The [CI workflow](.github/workflows/ci.yml) defines TypeScript/build, lint and dependency-audit jobs. [CodeQL](.github/workflows/codeql.yml) defines separate static analysis. Consult current workflow runs rather than treating the presence of a workflow as a passing status.

## Deployment and operations

The application is hosted through Vercel. Configure the deployment-specific public API origin and integration values before building. The companion backend must already be reachable and configured for that frontend origin. Review staging authentication, role/tenant boundaries, real-time connectivity, payment return behavior and push delivery before promoting a release.

The PWA manifest and root [`sw.js`](public/sw.js) support installation metadata and an offline navigation fallback. The root worker pre-caches a small fallback; it does not promise full offline ERP data access or background synchronization of all mutations.

## Current limitations and next verification steps

- Authenticated acceptance across all five portals and two isolated tenant fixtures should accompany a release. Source-level checks and mocked UI tests are not proof of live payment, messaging, AI, or browser-notification integrations.
- Browser notification delivery requires matching Firebase/VAPID/backend settings plus browser permission; source code alone cannot establish live external delivery.
- Full offline mutation synchronization and multi-currency accounting are not presented as supported capabilities. Existing finance interfaces focus on INR and Indian GST-related workflows.
- Keep CI and local tooling aligned as dependencies evolve; the current workflow lint invocation is legacy (`next lint`) while the manifest uses ESLint directly. Review the peer-version constraints before removing legacy peer resolution.

These are verification and maintenance priorities, not commitments to unimplemented roadmap dates.

## Documentation and contributions

- [Contributor guide](CONTRIBUTING.md)
- [Security reporting](SECURITY.md)
- [Portal visual-system notes](docs/operations/PREMIUM_PORTAL_UI.md)
- [Architecture notes](docs/architecture_guide.md) (historical design record; use current source and this README for setup)

Keep changes focused and reviewable. Use descriptive commits, run the relevant checks, and preserve the server-owned business and authorization contracts.

## Author and attribution

Built by [Preetham Gowda B](https://github.com/PreethamGowda-B) for SmartERP / Prozync Innovations.

Copyright © 2026 SmartERP Technologies (Prozync). All rights reserved. Unauthorized copying, reverse engineering, or redistribution of this software is strictly prohibited. The repository does not include a standalone open-source license; the existing attribution is retained.
