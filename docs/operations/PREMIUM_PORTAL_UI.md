# Premium portal design release candidate

## Scope

- One responsive visual system for Owner, HR, Employee, Customer and Super Admin: role accents, light surfaces, palette-compatible dark styles for existing dark-capable portals, layered CSS isometric artwork, staggered dashboard entrance, restrained hover depth and visible keyboard focus.
- Shared layout, sidebar, table header, card, status chip, page heading and mobile navigation styles apply across existing portal routes. Each of the five home dashboards has a dedicated composition and artwork; individual module pages are not wholesale rewritten.
- Owner dashboard foregrounds operational metrics and action center; invented historical sparkline series are removed. Attendance and budget meters represent actual current ratios supplied by the existing metrics endpoint, not forecast or history.
- HR retains approvals and recruitment; employee retains shift, job, supply and CNC actions; customer retains request/status/navigation; platform admin retains access verification and platform data.
- No new packages, API calls in the artwork, role gates, database migrations, backend changes, payment actions, or production deployment. Art is CSS geometry plus existing Lucide icons. Reduced-motion preference disables new entrance and depth animations.

## Verification

- Frontend test suite: 123 passing tests, including portal layout/auth guard, decorative 3D, active navigation, semantic status and honest KPI checks.
- Next.js production-mode build using explicit loopback development API: all 133 static pages generated, TypeScript successful. No production API used for the visual test.
- All five real dashboard entry points rendered in isolated headless Chromium at 1440 x 960 and 390 x 844 with synthetic read-only API profiles. Each passed heading/metric visibility, hero width/action containment, desktop/mobile artwork, document overflow and reduced-motion checks; screenshots reviewed. This is visual testing, not authenticated production business acceptance.

## Reproduce local visual fixture

Use an isolated checkout and Node 22+ with Chrome installed. In PowerShell:

```powershell
$env:NEXT_PUBLIC_APP_ENV = 'development'
$env:NEXT_PUBLIC_API_URL = 'http://127.0.0.1:3999'
$env:NEXT_PUBLIC_RAZORPAY_KEY_ID = 'rzp_test_fixture'
$env:NEXT_PUBLIC_SENTRY_DSN = ''
$env:SENTRY_DSN = ''
$env:NEXT_TELEMETRY_DISABLED = '1'
foreach ($key in @('NEXT_PUBLIC_FIREBASE_API_KEY','NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN','NEXT_PUBLIC_FIREBASE_PROJECT_ID','NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET','NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID','NEXT_PUBLIC_FIREBASE_APP_ID','NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID','NEXT_PUBLIC_VAPID_KEY','SENTRY_AUTH_TOKEN')) {
  [Environment]::SetEnvironmentVariable($key,'','Process')
}
npm test
npm run build
node scripts/verifyPortalVisuals.mjs --disposable
```

The visual fixture listens only on 127.0.0.1 during the check; it uses an isolated Chrome profile, rejects business writes and blocks external HTTPS in test pages. Its generated screenshots and JSON are synthetic test artifacts saved outside the repository. If Chrome is installed elsewhere, set SMARTERP_VISUAL_CHROME to its executable. Review dashboard and module pages on authenticated staging before deploying; previous CI dependency/security and production acceptance issues remain separate.
