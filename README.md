peduli bersama

# PeduliBersama

Discreet mutual aid for a local community with a trusted coordinator. A member posts a food request, or reports a neighbor who may need help. The coordinator reviews it privately. Other residents see only a coarse card, never a name, phone number, unit, or private note. One neighbor helps. Handover happens at a neutral point, or at the door by coordinator when the person cannot go out. No payments, no debt tracking, no scoring.

## Implemented versus planned

| ID | Feature | Status | Note |
| --- | --- | --- | --- |
| F-01 | Community and membership | Implemented | Schema, roles, guards, and a coordinator invite form. |
| F-02 | Phone OTP login | Implemented, simulated | Demo sender only. No real SMS. |
| F-03 | Ask for help | Implemented | Request form and feed. |
| F-04 | Help someone else and private tips | Implemented | Assisted request consent guard is enforced in the state machine. |
| F-05 | Coordinator review queue | Implemented | Verify, ask info, decline. |
| F-06 | Need feed | Implemented | Member cards use a privacy DTO. |
| F-07 | One neighbor claims | Implemented | Database enforces one live claim. |
| F-08 | Handover and closing | Implemented | Pickup and door delivery, confirm received, expiry job. |
| F-09 | Offers and coordinator match | Implemented | Match reuses claim logic. |
| F-10 | In-app notifications | Implemented | Web push is planned. |
| F-11 | Privacy and audit | Implemented | DTO boundary, leak test, event log. |
| F-12 | Basic metrics | Implemented | Community scoped. Export is planned. |
| F-13 | Accessibility baseline | Implemented | Text size, high contrast, reduced motion, labels, axe check. Manual screen reader pass is planned. |
| F-14 | Languages | Implemented | Bahasa Indonesia and English switch. |
| F-15 | Demo mode and seed data | Implemented | `pnpm seed` inserts simulated data. |
| F-16 | Abuse controls | Planned | |
| F-17 | PWA basics | Planned | |
| F-18 | Non-food help categories | Planned | Schema allows them, UI is food only. |

## Evidence status

Confirmed: one interview with the Ketua RT of the team cluster, team observation, and the BPS figure that food is 74.70% of the March 2026 poverty line.

[TODO: HUMAN EVIDENCE NEEDED: interviews with elderly residents and people with disabilities, plus caregiver consent workflow.]

## Simulated data

OTP codes are never sent by SMS. Seeded people and requests are simulated. No real personal data is used in the demo. A `DATA SIMULASI` banner is shown when demo mode is on.

## Verification

```bash
pnpm secret-scan
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm e2e
```

CI runs migration, seed, unit tests, Postgres constraint tests, build, and browser checks on every push and pull request to `master`.

## Deployment

Deploy to Vercel with the Neon database URL and the platform environment variables listed in `.env.example`. Any non-Neon `postgres://` URL uses the node-postgres driver, so local Postgres and Neon both work without code changes. Run `pnpm db:migrate` after each deployment that changes the schema. Schedule `POST /api/jobs/tick` with `Authorization: Bearer $JOBS_SECRET` on an hourly interval. Use `GET /api/health` for warm-up checks and uptime monitoring.

Keep `DEMO_MODE=false` for any real pilot. Set it to `true` only for simulated demonstrations, which also shows the `DATA SIMULASI` banner.

## Evidence gaps

Interviews with elderly residents and people with disabilities are still outstanding. No pilot has run. No claim in this README depends on those results.
