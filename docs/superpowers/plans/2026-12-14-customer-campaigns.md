# Customer campaigns implementation plan

Goal: Bring the existing customer campaign collection, details, lead tab and confirmation dialogs into parity with approved REFFER-ME frames on branch `ghufran`.

Architecture: Keep existing Expo Router routes and authenticated API hooks. Isolate campaign-specific rendering in `customer-campaign-screens.tsx` and `customer-campaign-components.tsx`. Add an opt-in campaign layout to the shared Workspace so unrelated screens retain their layouts. Reuse existing fonts, colors, cards, asset files and auth session.

- [x] Add browser coverage for all/active/draft/empty collection states, whole-card navigation, campaign status filtering, pause/reactivation, failed mutations and delete cancellation/confirmation. Use intercepted fixtures only.
- [x] Implement campaign summary cards, metrics, tabs, information rows, actions and confirmation dialogs from the fetched Figma design contexts. Preserve API-driven content and capabilities.
- [x] Apply 20px screen margins, 44px header, 16px section gaps, 34px tabs, 48px primary action and 84px navigation to campaign routes only. Use runtime safe areas for actual devices.
- [x] Give the campaign lead tab the separate compact header/summary/filter layout in frame 412:1831. Avoid fetching leads until this tab opens.
- [x] Run `npm run lint`, `npm run typecheck` and the focused browser verifier. Capture 402×874 screenshots and compare with Figma. Check 320px viewport for overflow.

Figma references: collection 412:1620; details 412:1741; leads 412:1831; empty 412:1923; paused 412:1993; drafts 419:3563; active 419:3646; pause dialog 419:3541; delete dialog 419:3552.

Campaign creation already exists and remains reachable from Create campaign and draft cards; its visual refinement is a subsequent screen group. No dependencies are added to the app.

Validation: lint and typecheck pass; focused browser verifier passes all collection/detail/lead/dialog interactions at 402×874 and overflow checks at 320×700. All 11 auth-client tests pass. The separate auth-field parity suite cannot start because this checkout lacks the adjacent web project source `src/features/freelancer/payout-details.ts`. Native device checks remain outstanding. User instruction: do not commit or push; leave all changes local.

Final checks: code review fixes verified by a long lead-list scroll regression plus restricted-capability and closed-campaign checks. Android and iOS production bundle export succeeded to `/tmp/reffer-campaign-native-export`. No commits or pushes were made.
