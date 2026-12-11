# Vighnaharta Boys PG

## Run locally

```sh
npm install
npm run dev
```

## Configure manager login

1. Create a Supabase project and enable email sign-up in **Authentication → Providers**. The app has a **Create account** option and supports email confirmation.
2. Copy `.env.example` to `.env.local`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the project URL and public anon/publishable key from Supabase. Never use a service-role key in this browser app.
4. In **Authentication → URL Configuration**, allow your app URL (for local development, `http://localhost:5173` or `http://127.0.0.1:5173`) as a redirect URL.
5. Restart the Vite server, create the manager account, and confirm the email if prompted.

Supabase's default email sender has low rate limits. If confirmation emails are being rate-limited, wait before requesting another, or configure a custom SMTP provider in the project's **Authentication → SMTP Settings** for higher sending limits. The app also adds a 60-second cooldown between resend attempts.

## Enable automatic workspace sync

In the Supabase project's **SQL Editor**, run this once to create the account-scoped table and enable row-level security:

```sql
create table public.workspace_data (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (key in (
    'vighnaharta-residents-v1',
    'vighnaharta-rooms-v2',
    'vighnaharta-payments-v1',
    'vighnaharta-inquiries-v1',
    'vighnaharta-settings-v1'
  )),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.workspace_data enable row level security;

create policy "Managers can access their own workspace data"
on public.workspace_data
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
```

Once configured, tenant, room, payment, inquiry, and settings changes are automatically synced to Supabase while signed in. The sidebar shows the sync state; if loading or saving fails, the error is displayed there. Existing browser data is used as the initial data for the first signed-in account. Records are isolated by Supabase user ID; only create accounts for managers who should have separate workspaces.

Resident documents are still stored in this browser's IndexedDB and are not uploaded to Supabase. The Aadhaar WhatsApp action opens a prefilled message to the tenant; the manager must review and send it, and the tenant attaches the document in WhatsApp.

## PhonePe payment backend foundation

The PhonePe backend foundation uses Supabase Edge Functions and a separate `phonepe_rent_payments` table. It creates a hosted PhonePe PG checkout (which can present UPI QR, depending on the PhonePe account configuration) and only changes that backend payment record to `paid` after an authenticated PhonePe `checkout.order.completed` webhook with a matching order ID and amount. Failed webhooks never mark a rent payment paid.

This is not yet connected to the existing browser payment ledger. The current app stores that ledger in `localStorage` and does not currently invoke the new functions. A signed-in manager flow and a ledger sync/read path must be connected before tenants can start checkout from the app and see webhook-confirmed payments reflected in the Payments page. Do not treat a tenant screenshot or redirect back from checkout as payment confirmation.

### Deploy the PhonePe foundation

1. Link the Supabase CLI to the project and apply the migration:

   ```sh
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```

2. Set Edge Function secrets in Supabase. Use sandbox credentials first; never put PhonePe secrets in a `VITE_` variable or browser code.

   ```sh
   supabase secrets set PHONEPE_ENV=sandbox PHONEPE_MERCHANT_ID=YOUR_MERCHANT_ID PHONEPE_CLIENT_ID=YOUR_CLIENT_ID PHONEPE_CLIENT_SECRET=YOUR_CLIENT_SECRET PHONEPE_CLIENT_VERSION=YOUR_CLIENT_VERSION PHONEPE_WEBHOOK_USERNAME=YOUR_WEBHOOK_USERNAME PHONEPE_WEBHOOK_PASSWORD=YOUR_WEBHOOK_PASSWORD PAYMENT_APP_ORIGIN=https://YOUR_APP_HOST
   ```

   `PHONEPE_MERCHANT_ID` must match the merchant ID in PhonePe's callbacks. `PHONEPE_WEBHOOK_USERNAME` and `PHONEPE_WEBHOOK_PASSWORD` are the SHA webhook credentials configured in the PhonePe Business dashboard. `PAYMENT_APP_ORIGIN` must be the exact deployed app origin, including scheme and port if present. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions.

3. Deploy both functions:

   ```sh
   supabase functions deploy phonepe-create-order
   supabase functions deploy phonepe-webhook
   ```

4. In the PhonePe Business dashboard, create a SHA-authenticated webhook at:

   ```text
   https://YOUR_PROJECT_REF.supabase.co/functions/v1/phonepe-webhook
   ```

   Subscribe to `checkout.order.completed` and `checkout.order.failed` only. Configure the same webhook username and password used above. Keep the webhook on sandbox while testing; switch `PHONEPE_ENV` and webhook configuration to production only after PhonePe has enabled the merchant account.

The authenticated `phonepe-create-order` function accepts a JSON body containing `residentId`, `rentMonth` (for example `March 2026`), and `amountPaise` (integer paise; ₹1 = 100). It returns `merchantOrderId` and `redirectUrl`. It requires a valid Supabase manager access token. The webhook validates PhonePe's documented SHA-256 authorization header, checks the saved order and exact amount, and applies duplicate events idempotently. Managers can read only their own rows; clients cannot insert or change payment status.

### WhatsApp reminders

WhatsApp automation is intentionally not enabled yet because no WhatsApp API provider was selected. The current app's WhatsApp action only opens a prefilled message for a manager to review and send. Scheduled delivery on the due date needs a selected provider, credentials stored server-side, approved message templates/recipient consent, and a scheduled server job. Do not describe the current WhatsApp link as an automatically sent reminder.
