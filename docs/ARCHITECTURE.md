# Architecture: webhook -> queue -> DM

OpenDM is a Next.js app on serverless functions with Supabase Postgres as its
store and its queue. One Meta webhook event becomes a row in `job_queue`, and a
worker claims that row and sends the DM. This page is the map; code comments in
each file hold the detail.

```mermaid
flowchart TB
  Meta["Meta webhook<br/>comment, DM, postback, story"] -->|"POST /api/webhook"| Route["webhook route<br/>verify HMAC over the raw body"]
  Route -->|"403 if invalid, else 200 at once"| After["after(): work continues<br/>in the same invocation"]
  After --> Admit["inbound admission<br/>dedupe + shed accounting"]
  Admit --> IGRoute["processWebhook<br/>Instagram"]
  Admit --> FBRoute["processFacebookWebhook<br/>Facebook Page"]
  IGRoute -->|"keyword / story / reel / opt-out"| Queue[("job_queue<br/>dedupe_key UNIQUE")]
  FBRoute -->|"comment / message / postback"| Queue
  Queue -->|"claim_due_jobs<br/>FOR UPDATE SKIP LOCKED"| Engine["engine<br/>classify each job"]
  Cron["cron endpoint<br/>every minute"] --> Engine
  Engine --> IGJob["processJob<br/>Instagram"]
  Engine --> FBJob["processFacebookJob<br/>Facebook Page"]
  IGJob --> Send["Meta Graph API<br/>send DM / reply"]
  FBJob --> Send
  IGJob -.->|"qualifying reply"| Fu[("automation_follow_ups")]
  Fu -->|"delayed follow_up job"| Queue
```

## Component map

| Piece | File |
|---|---|
| Webhook route (HMAC, 200-fast, `after()`) | `src/app/api/webhook/route.ts` |
| Cron / maintenance endpoint | `src/app/api/cron/process-jobs/route.ts` |
| Inbound admission (dedupe, shed) | `src/lib/automation/inboundRateLimit.ts` |
| Instagram event routing | `src/lib/automation/processWebhook.ts` |
| Facebook Page event routing | `src/lib/facebook/processFacebookWebhook.ts` |
| Job queue | `src/lib/automation/queue.ts` |
| Queue engine (claim, classify, retry) | `src/lib/automation/engine.ts` |
| Instagram job processor | `src/lib/automation/processJob.ts` |
| Facebook Page job processor | `src/lib/automation/processFacebookJob.ts` |
| Comment private-reply reservations | `src/lib/automation/reservations.ts` |
| Follow-up messages | `src/lib/automation/followUps.ts` |
| Opt-out and suppression | `src/lib/automation/optOut.ts` |
| Link click tracking | `src/lib/automation/linkTracking.ts` |
| Keyword matching and `{username}` | `keywordMatch.ts`, `personalize.ts` |
| Flow-graph automations | `flowEngine.ts`, `flowGraph.ts` |

## The path of one event

1. **The route verifies before anything else.** `POST /api/webhook` checks the
   HMAC-SHA256 signature over the raw body and answers 403 when it is wrong, with
   no database work first. A verified event gets its 200 immediately; the real
   work runs in `after()`, so Meta never waits on a DM.
2. **Admission bounds the background work.** A retried event (same key) is
   dropped as a duplicate without consuming quota; a distinct event over the
   account's window is shed and recorded in metadata, not silently lost.
3. **Routing matches automations.** The Instagram and Facebook processors read
   the event (comment, DM, story reply/mention, reel share, postback, opt-out),
   check the account's active automations and enqueue one job per match with a
   `dedupe_key` derived from the automation and the event.
4. **The engine drains the queue.** `claim_due_jobs` uses
   `FOR UPDATE SKIP LOCKED`, so concurrent invocations never process one job
   twice. It is called right after enqueueing (the fast path: most DMs go out
   seconds after the comment) and every minute from cron, which also sweeps
   follow-ups, refreshes tokens and prunes old rows. Retries back off 5s, 25s,
   125s.
5. **The processor sends.** `processJob` / `processFacebookJob` build the
   response, apply the safeguards below and call Meta.

## Safety rails

- **Dedup, in layers.** Inbound admission drops retried webhook events; the
  `job_queue.dedupe_key` UNIQUE constraint makes a second job for the same event
  impossible even when admission fails open; a follow-up's key is derived from
  its durable row; and comment private replies take a reservation (below).
- **Pacing.** `check_and_record_dm_rate_limit` is an atomic Postgres RPC capped
  at 180 DMs/hour per account (a buffer under Meta's 200), each send waits a
  random 2-5 s, and a Meta policy/spam block (code 368) pauses the whole account
  for 24 hours instead of retrying into a ban.
- **One private reply per comment.** The reservation claims
  `(instagram_account_id, comment_id)` before Meta is called, so a crash after
  "Meta accepted" cannot produce a duplicate on retry. Success confirms it;
  provable non-delivery releases it; a permanent error or an **ambiguous**
  outcome marks it failed, terminally.
- **Fail closed on ambiguity.** A send whose outcome is unknown marks the
  reservation failed and raises `AmbiguousDeliveryError`: the engine fails the
  job and never reschedules it. An unavailable rate limiter is treated the same
  way (no send), not as permission.
- **Opt-out.** Suppression is checked when the webhook arrives (an opt-out
  phrase creates no job) and again before every send, including follow-ups.
- **Workspace binding.** Enqueue and execution both derive the workspace from
  the account row; an asserted workspace that disagrees fails closed.
- **Link tracking is the exception that fails open**: if it cannot rewrite a
  link it returns the original URL, because tracking must never break a DM.

## Where to test

`docs/TESTING.md` has the local flows; `npm test` covers the processors and
routing with a fake Supabase. The webhook shape and signature scheme are in
`tests/facebook-webhook.test.ts` and `tests/story-mention.test.ts`.
