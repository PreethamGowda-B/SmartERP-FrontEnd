# Browser notifications

The staff notification drawer has a Browser Notifications control with explicit Enable/Disable, a blocked-permission status, and a registration-unavailable status. Signed-in staff see an opt-in prompt; an account-specific dismissal persists during the tab session. A Chrome user must personally allow site notifications. In-app alerts are not dependent on this permission.

The dedicated /firebase-push/ registration uses the existing Firebase messaging client and VAPID key. The worker uses the standard Push API message envelope, validates the stored local account/company/role binding, rejects expired messages, deduplicates the persisted notification ID, and only permits same-origin role-appropriate click destinations. The root /sw.js retains its separate offline and background-sync behavior. Sign-out clears the current account binding and attempts token revocation/unsubscribe. No push token is logged or put in application localStorage; the SDK maintains its own registration.

Release backend first: the authenticated notification device API must return {ok:true,pushConfigured:true} before the UI reports the registration as enabled. This is readiness only, not a guarantee of actual FCM delivery. Make sure the Vercel production public Firebase configuration and NEXT_PUBLIC_VAPID_KEY match the Render Firebase project. The local env file did not have those public values; production configuration is not verified. Use Firebase Console web configuration and Web Push certificates without exposing any service-account private keys. See the backend release checklist. No actual user was messaged in testing.

Validation: 126 frontend tests and all 133 static pages in the production-mode build passed. The following local-only test uses synthetic identities and headless Chrome with a dedicated browser profile, not real Firebase or production credentials:

```powershell
node scripts/verifyBrowserPush.mjs --disposable
```

It registers the actual service worker, grants notification permission in the synthetic browser, uses Chrome DevTools to deliver a simulated Web Push message, confirms the displayed notification, checks duplicate suppression and tests the post-clear recipient guard. This does not prove the external FCM configuration is functioning. Test that separately with a dedicated staging test account and actual browser permissions.
