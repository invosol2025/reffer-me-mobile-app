# Reffer Me mobile

React Native / Expo SDK 58 app with the REFFER-ME authentication designs, local Manrope fonts, and the logo exported from Figma.

## Run

Use Node 24 (`nvm use`), then:

```sh
npm install
npm start
```

Press `a` for an Android emulator, or scan the Expo QR code with Expo Go. `npm run web` starts the browser preview. Auth also runs in Expo Go; no EAS build is required for local testing.

```sh
npm run typecheck
npm run lint
npm run test:auth
npm run test:auth-parity # requires the sibling reffer-me web project
npm run test:signup # requires Expo web on 8081; mocks API writes and email delivery
```

## Auth screens

- `/`: introduction and Freelancer / Customer selection
- `/auth/sign-in`: shared sign-in with account selection
- `/auth/sign-up`: contact details and passwords
- `/auth/verify-email`: email verification (also `?purpose=reset`)
- `/auth/identity`: Freelancer identity document
- `/auth/business-details`: Customer business details and trade license
- `/auth/application-submitted`: review confirmation
- `/auth/forgot-password`, `/auth/reset-password`, `/auth/password-updated`: password recovery

## Components

`src/features/auth/components/` contains the shared screen shell, branded background, fields, password visibility control, buttons, account type tabs, OTP input, document picker, choice sheets, status popup, and loading skeleton. Brand colors, fonts, and spacing live in `theme.ts`; `src/app/` files only expose route screens. `auth-context.tsx` owns the in-memory onboarding draft.

## API integration

Start `../refferme-backend` on port 4000. Existing databases need `npm run db:migrate` in that project (migration `022-signup-email-verification.sql`). Configure the backend's existing Brevo settings for OTP emails; no email credentials belong in this app.

Copy `.env.example` to `.env.local` if overriding addresses, then restart Expo:

- Native development defaults to the Expo LAN host at `http://<host>:4000/api/v1`. A phone must reach the backend over the same network. For an Android emulator on a different network, set `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000/api/v1`.
- Before a production native build, set `EXPO_PUBLIC_API_URL` to the deployed HTTPS API base URL including `/api/v1`.
- Web defaults to `/api/v1`. The Expo server forwards auth/uploads to server-only `MOBILE_API_UPSTREAM_URL` (default `http://127.0.0.1:4000/api/v1`) so browser auth uses the backend's httpOnly refresh cookie. Keep the proxy and web app on the same HTTPS origin in production. An explicit web API URL requires that origin in backend `FRONTEND_ORIGINS`.

Implemented flows: Customer/Freelancer login, signup drafts, server-issued signup email OTPs, resend cooldown, private multipart document upload, application submission, password-reset OTP verification, reset-password, refresh rotation and logout. There is no demo OTP. Pending accounts cannot sign in until approved. `/account` redirects an approved Customer to `/customer/overview` and a Freelancer to `/freelancer/discover`. The mobile workspaces use the existing authenticated backend APIs; no sample campaigns, leads or balances are inserted by the UI.

Native refresh tokens use Expo SecureStore; access tokens stay in memory. Web uses httpOnly cookies and memory-only access tokens. Startup restores a valid saved login silently within the backend's fixed seven-day session-family lifetime. Opening the app does not extend that deadline. A protected API returning 401 (or account-unavailable 403) clears the local login and redirects to Sign in without refreshing the rejected credential; ordinary resource-permission 403 errors preserve the login. Passwords and document contents are never persisted by the app. Onboarding credentials/forms stay in memory; if the app closes, re-enter the original email/password on Create account to securely resume a DRAFT application. Re-select the document before submitting. Form validation matches the backend's 8–12 character password policy. Country, state and city options use the same country-state-city dataset as the web app. Country calling codes and phone validation use libphonenumber-js.

Use a real delivered email code for manual testing. Automated backend tests use a disposable PostgreSQL database and a loopback email stub, and never deliver mail externally. Native keyboard, document picking and SecureStore behavior still need a device check before release.

## Languages

English is the first-launch language. The language control on auth screens and workspace headers offers English, العربية, हिन्दी, and اردو. The app stores the selection locally and updates the open screen in place. The language provider keeps form state, file selections, and route parameters in memory while direction changes.

Signed-in sessions adopt a supported `profile.preferredLocale` from login or refresh. The app saves account preferences with `PATCH /auth/preferences` and `{ preferredLocale }`. A failed save leaves the selected language active and exposes Retry in the language sheet. Pending saves are stored by account so one user's retry cannot be sent for another user. Account sync requires the same preference-enabled API deployment used by the web app.

The checked-in catalogs come from the web app's `src/messages` and `src/i18n`. Run `npm run i18n:sync` from this repo when the adjacent web catalogs change, then review and commit `src/i18n/generated/`. For another checkout, run `node scripts/sync-i18n.cjs /path/to/refferme-frontend`. Use `npm run i18n:check` to check key coverage and parsed ICU signatures offline. To check drift against the source checkout, pass its path to `node scripts/sync-i18n.cjs --check`.

Add shared strings in the web catalogs first. Add copy unique to mobile in each locale under `src/i18n/mobile/`, with the original English string as the key. Pass names, amounts, and campaign titles as ICU values where a sentence needs them. The app stores the underlying input data and identifiers in their original formats.

Run `npm run test:i18n` for locale storage, formatting, and the API client contract. Start Expo web, then run `npm run test:i18n-ui` with Chromium available and Playwright installed in the adjacent web checkout. The browser tests use mocked API responses and cover RTL, live form and file preservation, and account save and retry for both workspace roles.

## Auth field parity with the web app

The auth forms in `../reffer-me` are the field and validation reference:

| Flow | Mobile fields/options |
| --- | --- |
| Shared signup contact | Full name, email, mobile and optional WhatsApp with searchable country calling codes, password, confirm password |
| Freelancer contact | Country and searchable city, with free-text city fallback when the dataset has no cities |
| Customer business | Company name, trade license number, country, state/emirate, city, optional VAT number, trade license document |
| Freelancer identity | Emirates ID or passport, document number (150 characters), identity document |
| Freelancer payment | Bank Transfer, e& money, Payit, du Pay; account/wallet holder; bank name and account/IBAN or wallet mobile number; add/remove extra payment accounts; add payment details later |
| Login/recovery | Email, password; reset email, six-digit OTP, new password and confirmation |

Freelancer country/city are collected on the contact step as on the web. Customer state and city are selected independently within the chosen country, matching web behavior. Payment validation and normalization match the web helpers; primary, secondary and all additional accounts are included in submission. Skipping payment details sends explicit nulls for all payout fields. `test:auth-parity` compares the mobile datasets and validation directly against the web source.

## Figma parity

The approved [REFFER-ME file](https://www.figma.com/design/U1eCfCRfaSiHxI56dYctPH/REFFER-ME?node-id=76-4) is the visual source of truth. Reuse the auth components without redesigning the screens or rewriting the copy.

- Welcome: `169:787`, `169:827`
- Sign in: `97:476`, `136:555`
- Signup: `136:97`, `136:272`
- Verification: `136:152`, `136:327`, `136:634`
- Business / identity: `136:243`, `136:418`
- Password recovery: `136:599`, `136:725`, `136:772`
- Application submitted: `216:711`, `136:464`

At the 402 × 874 reference size, browser checks confirmed the original positions and dimensions of headings, fields, actions, and success cards. The system status bar is native; no fake iPhone clock or notch is rendered inside the app. On smaller devices, text wraps and forms scroll.

`assets/brand/` contains the original Figma logo, decorative background, back arrow, password eye, and success mark. The welcome background is an exported still of the original café video; video playback is not implemented.


## Mobile workspaces from Figma

Source: REFFER-ME, page `76:4`. The 72 canvas frames include the existing authentication screens, three animated splash states, role-specific workspaces, and popup/filter/status variants. Shared cards, navigation, dialogs, forms, metrics, badges, tags, skeletons and typography live in `src/features/workspace/components.tsx`; route files compose the feature screens.

- **Freelancer:** Discover and filters; saved campaigns; campaign details/product guides; lead introduction, consent, attachments and success dialog; lead filters/detail/activity; wallet, earnings, withdrawals and history; preference tags and saved bank accounts; profile and reward statements.
- **Customer:** Overview; all/active/draft/empty campaign collections; campaign overview/leads/paused states; pause/delete confirmations; four-step campaign creation with saved drafts, standard/featured review and demo/card checkout; lead pipeline and all five lead stages; follow-up and reward approval dialogs; reward statements; campaign payments; notifications; search; profile.
- **Backend boundaries:** Profile name and notification settings persist. Email, mobile and city are displayed read-only because the current profile API does not accept edits to them. The photo picker currently previews a photo on that screen only; there is no account photo upload/sync endpoint. Commission slabs are not implemented by these screen changes; campaign rewards still follow the existing fixed/percentage backend rules.
- **Payments:** Checkout is explicitly demo-only. Dummy card values are validated locally and cleared; they are never included in the publish request. Withdrawal requests use server balances, saved payout details and idempotency keys.
- **Files:** Product guides and lead attachments are downloaded with the signed URL and authenticated request. Browsers save a Blob; native apps open the OS share sheet and remove the temporary cached file afterward.

Run the backend on port 4000, then `npm run web -- --port 8081` with Node 24 (`.nvmrc`). On a physical phone, use the Expo URL printed by `npm start` and ensure the backend is reachable on the same network. A native development build must include the installed `expo-file-system` and `expo-sharing` modules.

Validation commands:

```bash
npm run lint
npm run typecheck
npm run test:auth
npm run test:auth-parity
node tests/workspace-ui.cjs
npx expo export --platform ios --platform android --output-dir /tmp/reffer-mobile-native-export
```

The browser verifier uses the adjacent web project's existing Playwright installation and an installed Google Chrome browser. Start Expo on port 8081 first (or set `MOBILE_TEST_URL`). It intercepts API requests with isolated fixtures, checks mutations/validation and mobile overflow, and writes screenshots/results to `/tmp/reffer-mobile-verification`. It never writes to the real local database. Native bundle export verifies compilation; camera/file pickers, OS sharing, safe areas and keyboard behavior still need testing on physical Android/iOS devices.


## Customer campaign screen verification

Campaign list, Active/Draft/empty states, details, paused state, campaign lead status filtering and pause/delete dialogs follow the approved customer frames. Campaign presentation is isolated in `src/features/workspace/customer-campaign-screens.tsx` and `customer-campaign-components.tsx`; creation and checkout retain their existing implementation.

Start Expo web on port 8081, then run `node tests/customer-campaigns-ui.cjs` with Playwright available. If Playwright lives outside this app, set `PLAYWRIGHT_MODULE` to its module directory. The verifier intercepts every API request and checks cancellation, error recovery, status versions, whole-card navigation, draft routing and 320px overflow. Screenshots are saved in `/tmp/reffer-customer-campaigns` (override with `MOBILE_TEST_OUTPUT`). Native safe areas, VoiceOver/TalkBack and touch interactions still need device verification.

## Startup timing

The root mounts authentication and font loading together. The native splash hides when the first JavaScript view lays out; the Figma logo animation runs above the navigator while initialization proceeds. The animation has a three-second fallback for missing native callbacks, and session restoration uses an eight-second network timeout. A temporary connection failure preserves the stored native refresh token for a later retry. The first Expo Go launch can still take longer while Metro compiles and transfers the JavaScript bundle; the app cannot hide Expo Go’s native loader before its JavaScript runs.

`node tests/startup.test.cjs` covers interrupted/missing native callbacks, reduced motion and unmount cleanup. `node tests/startup-ui.cjs` checks delayed real font downloads, parallel initialization and restored-session routing against a temporary Expo web preview on port 8082. Set `MOBILE_STARTUP_TEST_URL` to use another port.


Splash artwork uses the original Figma variants: the faint 48px white-chain icon, the full 72px white-chain icon, then the 72px duotone icon (lime upper link / white lower link) and the original exported wordmark. `node tests/splash-parity-ui.cjs` samples these three stages at a 402×874 viewport and checks their geometry, colours and automatic exit; it uses the temporary preview URL configured by `MOBILE_STARTUP_TEST_URL` (default port 8082).

The active Welcome screen uses the referral illustration and reusable account-role cards. The previous café-photo design is preserved unchanged (apart from the component name) in `src/features/auth/screens/welcome-screen-classic.tsx`, including its original asset. To restore it, change the re-export in `src/app/index.tsx` to `@/features/auth/screens/welcome-screen-classic`.

The Welcome hero now tells a three-stage referral story (Share → Connect → Earn), with a gentle card transition and reduced-motion support. The earlier orbit illustration is retained in `src/features/auth/components/referral-illustration-orbit.tsx`. Its editable Share/Connect/Earn screens are maintained in the REFFER-ME Figma file, starting at node `169:827` (Share). The separate Welcome wireframe previously placed on Reffer Me was removed at the user's request; future HCI wireframes belong in a separately agreed academic artifact. Click the story card in the Figma prototype to advance stages; the app advances automatically. Existing Welcome/auth frames remain intact.

Earlier Welcome illustrations remain available as code components. The active video-backed Figma designs are Welcome / Customer (`169:787`) and Welcome / Freelancer (`169:827`), beside their existing Login/Signup flows. Previous-version Figma copies and the lower duplicate were removed at the user's request. Role cards use direct Navigate links between these two screens; no prototype state variables were added.

Current Welcome (`169:827` in Figma) no longer includes the Share/Connect/Earn section or its looping animation. The components and previous Figma layouts are preserved for reference. No background video has been added.

Welcome now uses the user's café video as a local, silent 720px background (`assets/media/welcome-background.mp4`, about 0.89 MB). Its eight-second loop blends the seam; a matching JPEG poster is shown immediately and stays visible until the first decoded frame. The background player is only mounted while Welcome is focused, the app is active, and reduced motion is off. Missing/slow video never gates the screen or its controls. Branding and copy use an inverse treatment over a green gradient; Log in uses the existing lime primary button. The editable Figma screen uses this exact poster and overlay; video playback remains in the app.

Sign-in uses “Welcome back” and a role-specific subtitle, a rounded icon-only Back button beside the compact logo, and a scrollable form positioned 40px above the available-area center to reduce the gap below the logo. Both Figma login screens (`97:476`, `136:555`) are synchronized with this layout and the faded chain background. Create account shares this background and compact header; the remaining auth screens retain their existing Back labels.

Login and Create account use the static shared `AuthBrandBackground` component: the existing chain-only SVG is enlarged, faded to 6.5%, tilted 12 degrees, and centered at 54% of screen height. The approved login layout and both editable Figma screens are final. Unused oval variants, animation loops/listeners, sampled motion data, preview videos, Figma backup screens and unused oval components have been removed.

Create account Customer (`136:97`) and Freelancer (`136:272`) screens reuse the login background and the 44px icon-only `BackButton`, with the compact logo beside it. The header is fixed while the registration form scrolls. `BackAction` delegates icon-only rendering to this shared component; the original login layout is retained.

Create account polish: joined phone fields combine the calling-code selector, divider and number inside one border; the selected country flag appears beside the dialing code and also in the picker list, with compact 4px gaps before the code and chevron; the prefix hugs its contents and leaves 6px before the divider. Shared SelectField controls show a down chevron. The signup heading starts at y=140 on the reference 402×874 screen; the compact header remains at y=74. Password-eye artwork uses a lighter 1.4px stroke with its 44px touch target preserved. Editable Figma phone/select components mirror these controls.

Signup now follows Your details → Business details (Customer) / Identity details (Freelancer) → Verification, matching the website. Shared `SignupProgress` renders three slim segments and a compact “1 of 3” badge. Contact and document forms use Continue; the document form saves the details/uploads before requesting email OTP. Only the final verification screen submits the saved application for approval. Signup screens share the static brand background and reusable icon-only header back button.

Validation: auth-client and web/mobile field-parity tests cover existing contracts. `test:signup` checks both roles from contact details through document upload, masked-email OTP, invalid codes and final submission. It also verifies retry after a failed submission does not attempt to reuse the consumed OTP. These browser checks mock API writes and never create accounts or send email.

Required auth fields use a reusable red `RequiredMark` within `FieldLabel`, with matching `aria-required` semantics on inputs/selectors. Optional WhatsApp/VAT labels omit the word optional and have no star. Document uploads and visible payment fields are marked according to their existing validators. Existing Figma field components expose a styling-only Required boolean property; no prototype state variables are introduced.

## Laptop Android testing

Android Studio Rabbit 3 (2026.2.3) is installed in the user application directory and available as **Android Studio** in Applications. The existing SDK is reused at `~/Android/Sdk`. Device Manager contains **REFFER-ME Android 35** (`RefferMe_API35`, Pixel 5, API 35, 2GB RAM and a 2GB data image). Expo Go 58.0.6 is installed for this project's SDK 58.

Run `npm run android:emulator` from this project. It opens the virtual phone, reuses Expo on port 8081 when already running, or starts Expo with the project's Node 24 version. Keep the Expo terminal open. The optional `REFFER_ME_METRO_PORT` and `REFFER_ME_AVD` settings select another server port or virtual device. The backend must run separately on port 4000 for API features; Android reaches the laptop at `10.0.2.2`.

The launch command uses a manual-start user service (`reffer-me-emulator.service`) so the emulator stays open when the launcher terminal exits. It is not enabled at login. It disables RAM snapshots to conserve disk space while retaining installed apps and their data. First boot takes longer than reopening an already-running emulator. Studio's user launcher removes inherited VS Code Snap GTK settings, which otherwise caused a startup crash. Installation reused the existing SDK and KVM support; only the explicitly approved pip/uv/yarn download caches were cleared.

As of 2026-12-10 the mobile verification screen uses shared `EmailVerificationForm`: a masked recipient, compact white card, outlined six-digit input, Change email, resend cooldown and Verify and submit. Send/resend and verify use `/auth/signup/:id/email-otp` and `/auth/signup/:id/verify-email` with the scoped draft token, followed by `/auth/signup/:id/submit`. Email credentials stay on the backend. Live backend and Expo API bridge reject unauthenticated OTP requests; automated signup tests mock delivery and do not prove inbox receipt.

Figma synchronization completed on 2026-12-10 after the owner enabled edit access. The existing Customer/Freelancer signup and details frames, both signup OTP screens, reset OTP, Forgot password and Reset password now reflect the current app layout. The canvas sequence is contact → details → verification, with the existing approval frames retained. Nineteen direct tap Navigate links were verified, and long forms have vertical scrolling. No prototype state variables or conditional logic were added.

Signup and details screens use plain shared fields. The extra grouping cards and headings such as Account security, Contact details and Your location were removed from both app and Figma after the user's correction on 2026-12-10. Only the OTP form uses the shared `VerificationCard`; the original Payment details heading remains on the identity form. All auth screens retain the faded chain backdrop and three-stage signup progress. Both OTP purposes reuse `EmailVerificationForm` and mask the recipient address. Main Figma components are on Components: `Auth / Verification card` (`613:4410`), reusable field groups, `Auth / Signup progress` (`613:4482`), `Auth / Verification recipient` (`613:4470`), outlined OTP input and document upload. Screens retain editable text, vector assets and direct Navigate links.

The Freelancer Discover banner uses an explicit `Hero` discovery style: compact 160px minimum height, 20px padding, brand green, a lime referral line and faded static chain artwork. Existing copy is preserved. Other workspace banners retain their original style. Editable Figma main component `Freelancer / Discover banner` (`638:510`) is on Components and its instance is on Discover (`136:827`). The app layout was checked at 402px, 360px and 320px widths; the narrowest view grows to 172px to accommodate wrapping.

Active screens share `screenLayout.horizontalPadding = 20` for outer horizontal margins. Auth headers/forms/skeletons, Welcome and workspace headers/content/footers use this value; selection sheets and dialog backdrops align with it. Internal card/input spacing and modal max-widths remain separate. Matching Figma screen containers were updated with the existing Space/20 token, using fill sizing for full-width rows. The preserved Classic Welcome stays unchanged. Verified at402px and320px with mocked APIs; customer/freelancer signup, OTP and reset flow checks pass.
