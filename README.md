# Setu

Setu is a responsive, text-only social app built with Next.js App Router,
TypeScript, Auth.js, and MongoDB Atlas.

## Phase 1

- Email/password and Google sign in
- Secure password reset by email
- Unique usernames and display names
- People search by username or display name
- Text posts, likes, and comments
- Longer-form community articles with editing, views, likes, comments, and shareable links
- Notifications for new follows, likes, and comments
- Cursor-paginated feed, search, and comments
- Server-side validation and MongoDB-backed rate limits

## Architecture

- `src/app` contains App Router pages and server API route handlers.
- `src/components` contains responsive client components.
- `src/auth.ts` configures Auth.js credentials sessions with JWT cookies.
- `src/lib/db.ts` owns the server-only MongoDB connection and index setup.
- `src/lib/rate-limit.ts` uses MongoDB counters for basic abuse protection.
- Password reset tokens are hashed before storage and expire after 30 minutes.
- MongoDB credentials and SMTP credentials remain server-only.

The app uses MongoDB Atlas rather than Firebase because the launch data is
document-oriented and MongoDB provides native server-side constraints,
indexes, atomic counters, and cursor pagination without browser SDK exposure.

## Local setup

1. Use Node.js 20.19 or newer.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a MongoDB Atlas cluster and database user. Allow your local IP in
   Atlas Network Access.
4. Copy `.env.example` to `.env.local`.
5. Fill in `MONGODB_URI`, `AUTH_SECRET`, `APP_URL`, and SMTP values.
6. Create a Google OAuth 2.0 Client ID. Add
   `http://localhost:3000/api/auth/callback/google` as an authorized redirect
   URI, then set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
7. Start the app:

   ```bash
   npm run dev
   ```

Open `http://localhost:3000`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Server-only MongoDB Atlas connection string |
| `MONGODB_DB` | Database name; defaults to `setu` |
| `AUTH_SECRET` | Random secret used to encrypt Auth.js session cookies |
| `AUTH_URL` | Public app URL used by Auth.js |
| `AUTH_TRUST_HOST` | Set to `true` for local and supported hosts |
| `AUTH_GOOGLE_ID` | Google OAuth 2.0 client ID |
| `AUTH_GOOGLE_SECRET` | Google OAuth 2.0 client secret |
| `NEXT_PUBLIC_GTM_ID` | Google Tag Manager container ID |
| `NEXT_PUBLIC_STUN_SERVER` | Optional WebRTC STUN server URL |
| `APP_URL` | Public app URL included in password reset emails |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP port, normally `587` or `465` |
| `SMTP_USER` | SMTP account username |
| `SMTP_PASSWORD` | SMTP account password |
| `EMAIL_FROM` | Verified sender address, for example `Setu <no-reply@example.com>` |

Generate a secure Auth.js secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Never commit `.env.local` or expose any of these values to client code.

## Commands

```bash
npm run dev       # development server
npm run lint      # lint
npm run build     # production build
npm start         # run the production build
```

## Launch requirements still needed

- Create a production MongoDB Atlas cluster, database user, and network rules.
- Configure a verified production SMTP sender and domain.
- Set production `AUTH_SECRET`, `AUTH_URL`, and `APP_URL`.
- Add the production callback URL to the Google OAuth client.
- Add a production domain and configure HTTPS.
- Add monitoring, backup/restore checks, abuse reporting, and moderation workflows.
- Review Atlas retention and capacity before public launch.
