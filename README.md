# PeduliBersama

Help for neighbours who need it, without making their name or address public talk.

A resident asks for food. They may also report a neighbour who needs help.

A coordinator checks the request in private. Other residents see a plain need card. The card has no name, phone number, unit, or personal note.

After approval, one neighbour can take the request. The handover happens at a neutral point. It can also happen at the door if the person cannot go out.

There is no payment, no debt note, and no score.

## How it works

```mermaid
flowchart LR
    A[Resident or neighbour] -->|asks or reports| B[Coordinator]
    B -->|checks in private| C{Approve?}
    C -->|yes| D[Need card with no identity]
    C -->|no| E[Rejected, not shown]
    D --> F[Neighbour claims]
    F --> G[Handed over]
    G --> H[Requester confirms]
    H --> I[Done]
```

The coordinator is the only person who needs to know who asked. A helper only needs to know what is needed and where to hand it over.

```mermaid
flowchart TB
    subgraph Private, coordinator only
        N[Requester name]
        P[Phone number]
        U[Unit or address]
        C[Personal note]
    end
    subgraph Shown to residents
        K[Need category]
        J[People and days]
        T[Handover point]
        S[Short status]
    end
    N -.never enters.-> K
    P -.never enters.-> J
    U -.never enters.-> T
    C -.never enters.-> S
```

An automated test checks this boundary. If an identity field reaches a resident card, the test fails.

## What works now

| Feature | What it does |
| --- | --- |
| Phone sign-in | The number is stored as a hash. The demo code is `000000`. Real code delivery is planned. |
| Need request | A form with categories, a calm urgency choice, and a note for the coordinator. |
| Coordinator queue | Review, ask for details, approve, or reject. Identity stays here. |
| Need cards | A filtered list with a load-more button and clear categories. |
| Claim | Open the detail first. Then choose "I can help". One active claim per need. |
| Handover and receipt | Neutral point or door delivery, then the requester confirms. |
| Offer | A resident offers an item. The coordinator matches it to a need. |
| Notifications | Grouped by need, with an unread count. |
| Metrics | Numbers from real data, with no invented percentages. |
| Two languages | Indonesian and English. |
| Accessibility | Text scaling, high contrast, reduced motion, clear labels, keyboard focus. |
| Authority console | A separate sign-in at `/otoritas` verifies coordinator applications. |

Planned next: real code delivery, a full PWA, metric export, and more help categories.

## Who sees what

The server decides the role from membership. It does not trust a sign-in button.

| Role | Sees |
| --- | --- |
| Resident | Need cards without identity, their own requests, their own status. |
| Coordinator | Requester identity, private notes, the review queue, matching, and invites. |
| Authority | The `/otoritas` page to verify coordinator applications. Not in the mobile menu. |

The authority console stands apart. It has no bottom tab bar. It has no account-menu link.

Sign-in uses `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the environment. If either is empty, access is denied.

## Demo data

Every person and request in the app is fictional. No real personal data is used. The demo label is quiet, just "example data", so the screen does not feel fake.

The app shows code `000000` instead of sending an SMS or WhatsApp message. Real code delivery is planned.

## Run it

```bash
pnpm install
pnpm db:migrate
pnpm seed
pnpm dev
```

Set the environment values in `.env.local` before you start. Open `http://localhost:3000`. To sign in, choose Resident, enter a number, then use code `000000`.

## Go live

One app serves both the screens and the API. Vercel runs the app; Neon stores the data. There is no separate backend.

- `DATABASE_URL` is the Neon connection string.
- Local Postgres also works without code changes.
- A daily job calls `POST /api/jobs/tick`. It uses `Authorization: Bearer $JOBS_SECRET`.
- `GET /api/health` is used for warm-up and monitoring.

The authority console lives at `/otoritas`. It is separate from the resident flow. Its account is set by `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the live environment.

## Tooling

A coding agent helped the team write the code and documents. The team gave the direction. The team reviewed the design, the language, and the final result.
