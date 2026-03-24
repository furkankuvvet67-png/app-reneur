# Warmly

Warmly is a relationship memory and reminder app built with Next.js and Supabase.

## What is wired already

- Supabase SSR client setup for Next.js App Router
- Email/password auth flow on the home page
- Session refresh middleware
- SQL schema for `people`, `interactions`, `follow_ups`, and `occasions`
- Row Level Security policies so each user only accesses their own data

## Environment

Create `.env.local` from `.env.example` and add your Supabase project values:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` can use the current anon key if you do not have a separate publishable key yet.

## Use a separate Supabase project for local development

If you want local work to stay isolated from production, create a second Supabase project just for development and use its credentials only in your local `.env.local`.

Recommended setup:

1. Create a new Supabase project for development.
2. In the new project, open `Project Settings -> API`.
3. Copy the project URL and anon or publishable key.
4. Replace the values in local `app-reneur/.env.local` with the development project values.
5. Open the Supabase SQL Editor for the development project and run:
   - [supabase/migrations/202603230001_init_warmly.sql](c:\Users\MSII\OneDrive\Masaüstü\APP-RENUER\app-reneur\supabase\migrations\202603230001_init_warmly.sql)
6. Start the app locally with `npm run dev`.
7. On the sign-in screen, confirm the `Connected project` host matches the new development Supabase project before testing.

Important:

- Keep production Supabase credentials only in your deployment platform environment variables.
- Keep development Supabase credentials only in local `.env.local`.
- Do not reuse the production project URL in local development if you want complete safety.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production email setup with Resend

For production, configure custom SMTP in Supabase instead of relying on Supabase's default email sender.

Recommended path:

1. Create a Resend account.
2. Verify your sending domain in Resend.
3. In Supabase, open `Authentication -> SMTP Settings`.
4. Enable custom SMTP and enter your Resend SMTP credentials.

Typical Resend SMTP values:

- Host: `smtp.resend.com`
- Port: `587`
- Username: `resend`
- Password: your Resend SMTP/API key
- Sender email: an address on your verified domain, such as `auth@yourdomain.com`
- Sender name: `Warmly`

After SMTP is connected:

- Keep email/password auth enabled in Supabase
- Decide whether email confirmation should stay enabled for production
- Test sign-up, confirmation, password reset, and resend-confirmation flows

Official docs:

- Supabase custom SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- Supabase production checklist: https://supabase.com/docs/guides/deployment/going-into-prod
- Resend docs: https://resend.com/docs

## Apply the database schema

Open the Supabase SQL Editor and run:

- [supabase/migrations/202603230001_init_warmly.sql](c:\Users\MSII\OneDrive\Masaüstü\APP-RENUER\app-reneur\supabase\migrations\202603230001_init_warmly.sql)

That script creates:

- `people`
- `interactions`
- `follow_ups`
- `occasions`

It also enables cascade deletes and RLS policies for per-user data protection.

## What is still demo data

The UI is authenticated, but the dashboard content is still powered by seeded arrays in:

- [src/lib/warmly-data.ts](c:\Users\MSII\OneDrive\Masaüstü\APP-RENUER\app-reneur\src\lib\warmly-data.ts)

The next implementation step is replacing those arrays with live Supabase queries and mutations.
