# THA staging deployment

**Cloudflare live demo** (`/portal/`, `/admin/`): uses a separate demo-only store (`tha-public-demo-v2`) rather than the former private staging store. Client: any fictional email, request OTP, enter `123`; admin: `admin@tha.com`, password `123`. No additional key or real email delivery. These shared credentials do not provide real authentication; never enter real client or sensitive information. The encryption seed remains server-side. The previous protected store is not migrated or deleted.

The instructions below apply to the separate Render/local private staging deployment.
Use a **new private GitHub repository** and the included Render Blueprint. The free web service may sleep after 15 minutes and lose its SQLite data when restarted. Only fictional data is allowed. For continued storage, set THA_STAGING_DATABASE_URL to a dedicated staging Supabase PostgreSQL connection string in Render's Environment settings (TLS verified). No production database may be used. A single persistent application instance is needed because room signals and short-lived media packets reside in memory.

Render generates THA_STAGE_KEY (private staging access code) and THA_STAGE_SEED (server encryption seed). Get the staging access code from the Render environment settings and share it privately with the demo tester. Keep the seed secret and never commit either value.

- Admin: /#admin. Email admin@tha.com, password 123, private staging access code.
- Client: /#resume. Request OTP using a fictional email and private staging access code, then verify using 123. The staging OTP is simulated and no email is actually sent. Sign-in uses the email as the account identifier.
- Live session: admin starts an instant session and shares its single-use client link privately. Guests can join without registering. Use two devices with cameras and headphones.
- Payments, email delivery, Zoom and signing remain disabled.
- Do not enable weak credentials on any production service. Configure real email delivery, strong credentials, a persistent production database and TURN credentials separately before going live.

Dependency security: the deployment package pins Next.js 16.5.2 based on the December 2026 security release. A new npm install and build, plus npm audit, are required before the live demonstration. The locally installed 16.3.5 was used to verify the application logic.
