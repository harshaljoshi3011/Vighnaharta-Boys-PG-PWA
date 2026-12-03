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
