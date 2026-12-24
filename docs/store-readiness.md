# ChYHab store readiness — local beta candidate, 24 Dec 2026

**Status: HOLD for store submission.** PWA manifest and local regression tests are preparation, not an App Store / Google Play binary or listing. No account, payment, signing key, provisioning profile, submission, or live publishing has been created.

## Evidence required before approval
- [ ] Owner confirms app identifier, support/contact URL, legal entity, ownership/licensing of all code, visual assets, fonts, learning material and marks; remove or replace material without redistribution rights.
- [ ] Real mobile Safari/Chrome install, permissions, offline shell, airplane-mode + reconnect, version update/rollback, accessibility, keyboard and screen-reader; ensure API and private data never appear in Cache Storage. Only public shell assets are offline. First visit without network cannot install; multiplayer, cloud AI, accounts and external resources are network-only.
- [ ] Student/child data minimization; adult/parent/guardian consent and age-appropriate experience where applicable; no real student production data during beta. Describe AI use, data handling, retention/deletion, local vs cloud features and all SDKs truthfully; no grades or fluency guarantees.
- [ ] In-app account deletion/data deletion if accounts can be created; verify backend/session revocation and secure deletion, recovery procedure, privacy URL, support URL and release-specific privacy disclosures.
- [ ] Test duplicate rewards, malformed or malicious input, cross-account access denial, budget controls, offline degradation and keyboard/screen reader in actual devices. Wallet currency in beta is virtual only and not redeemable.
- [ ] Evidence of consent and authorized image/audio assets; demo login credentials are synthetic and delivered through official review channel only if needed, never in repo.
- [ ] Store screenshots are real device output from reviewed binary, not marketing renders; bilingual and accessible descriptions; no unsubstantiated ranking or performance claim.

## Apple
- [ ] Choose meaningful app/native functionality rather than thin website wrapper; Apple's review guideline 4.2 requires sufficient functionality.
- [ ] Build, sign and archive with supported Xcode/SDK on Mac; confirm bundle ID, team, app privacy labels and permission purpose text; no hard-coded secrets.
- [ ] Real iPhone/iPad smoke tests; TestFlight internal/external review as applicable, then only authorized submission and verified App Store Connect status.
- [ ] Consult current [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) and [App Store Connect](https://developer.apple.com/app-store-connect/). Review and acceptance not guaranteed.

## Google Play
- [ ] Choose package ID, build Android App Bundle, sign through owner-approved process, verify target API requirements against the current [target API policy](https://support.google.com/googleplay/android-developer/answer/16561298).
- [ ] Fill Data safety, privacy and deletion disclosures ([user data policy](https://support.google.com/googleplay/android-developer/answer/10144311), [deletion policy](https://support.google.com/googleplay/android-developer/answer/13327111)); declare age/audience accurately.
- [ ] Internal/closed testing and production access. New personal developer accounts affected by the [testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465) currently need at least 12 opted-in testers for 14 consecutive days; account type and eligibility must be verified. This is not a shortcut to publication.

## Local checks
`node --check sw.js`, `node --test tests/nvu-pwa.test.cjs`, and `node --test` are reproducible gates. GitHub CI is configured for test-only execution where eligible, not release. VM service-worker tests do not replace browser/device tests.
