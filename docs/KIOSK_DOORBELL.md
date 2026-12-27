# Kiosk Offline Doorbell (zero-AI)

Replaces STR Management's `Kiosk offline alert (all units)` polling routine with a
timer-driven check that wakes the bot **only** when a kiosk changes state.

## What the old routine did (verified)
- Source: `GET https://www.mybransonvacation.com/api/kiosk-status` (heartbeats stored in
  private Vercel Blob under `kiosk-heartbeats/<unit>/<deviceId>.json`; tablets beat every ~3 min).
- Set up Nov 24, 2026: checks every 30 min from 7 AM to 10:30 PM CT daily (= 32/day = ~224/week),
  alerts when a kiosk "misses check-ins for more than 20 minutes", and when it comes back online.
  Units already dark at setup stayed quiet until they came back.
- Units (8 on `/api/kiosk-status`): The Penthouse, Rustic Ozark Retreat, Double Condo,
  Branson Family Haven (Indian Point), Woodland Retreat, Silver Dollar Hideaway,
  Silver Dollar Adventure Escape, The Whistle Stop at Notch.

## How the doorbell works
1. Vercel Cron calls `GET /api/cron/kiosk-doorbell` every 15 minutes (`vercel.json`).
   The Vercel team is on Pro, which allows sub-daily crons. The route requires
   `Authorization: Bearer $CRON_SECRET` (Vercel Cron sends it automatically).
2. It reads the same heartbeat records as `/api/kiosk-status` and marks a unit offline when it
   has never been seen or its newest beat is older than `KIOSK_DOORBELL_OFFLINE_MINUTES`
   (default 20).
3. It compares with the state it last reported, saved in private Blob `kiosk-doorbell/state.json`.
   The first run only records a baseline and never alerts.
4. If anything changed, it sends ONE webhook listing every changed unit. If a delivery fails,
   the change stays pending and is retried on the next tick. Unchanged ticks send nothing.
5. Changes detected between 10:30 PM and 7 AM CT are held and sent at the first tick from
   7:00 AM CT, matching the old routine's hours. If a kiosk drops and recovers overnight, nothing
   is sent. Set `KIOSK_DOORBELL_ALERT_HOURS=always` to deliver around the clock.
6. If `KIOSK_DOORBELL_WEBHOOK_URL` is not set, it still tracks state, sends nothing, and returns 200.

## Webhook request
`POST <KIOSK_DOORBELL_WEBHOOK_URL>` with JSON:
```json
{
  "source": "kiosk-offline-doorbell",
  "sentAt": "...", "sentAtCT": "...",
  "offlineAfterMinutes": 20,
  "summary": "The Penthouse went offline",
  "events": [{ "unit": "the-penthouse", "name": "The Penthouse", "event": "offline",
               "from": "online", "to": "offline", "lastSeenCT": "...", "battery": { "level": 100, "charging": true } }],
  "statusUrl": "https://www.mybransonvacation.com/reports/kiosks"
}
```
Headers:
- `Authorization: Bearer <KIOSK_DOORBELL_WEBHOOK_BEARER>` if set. This is what a Grok Bot webhook
  routine checks (its "sender key").
- If `KIOSK_DOORBELL_WEBHOOK_SECRET` is set: Standard Webhooks `webhook-id`,
  `webhook-timestamp`, `webhook-signature: v1,<base64 HMAC-SHA256(id.ts.body)>`, plus
  `x-kiosk-doorbell-signature: sha256=<hex HMAC-SHA256(body)>`.

## Environment variables (set in Vercel, never in code)
| Name | Purpose |
| --- | --- |
| `CRON_SECRET` | Already used by `/api/cron/shows-scout`; protects this route too. |
| `KIOSK_DOORBELL_WEBHOOK_URL` | Webhook URL of STR Management's webhook routine. Empty = no-op. |
| `KIOSK_DOORBELL_WEBHOOK_BEARER` | Sender key of that webhook routine. |
| `KIOSK_DOORBELL_WEBHOOK_SECRET` | Optional extra HMAC signing secret. |
| `KIOSK_DOORBELL_OFFLINE_MINUTES` | Optional, default 20. |
| `KIOSK_DOORBELL_ALERT_HOURS` | Optional, `always` to deliver overnight too. |

`?dryRun=1` reports what would happen without sending or saving state.

## Tests
`node --experimental-test-module-mocks --test scripts/tests/kiosk-doorbell.test.ts`
