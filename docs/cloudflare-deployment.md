# Cloudflare Pages + Workers deployment

Kotacet uses Cloudflare Pages for the React/Vite frontend and a separate Cloudflare Worker for the Hono API, WebSockets, Durable Objects, and scheduled cleanup. Both services use the same public origin:

- Frontend: `https://fless.cc.cd`
- API and realtime: `https://fless.cc.cd/api/*`
- Database: Neon PostgreSQL

The Pages project is deployed by GitHub Actions using Wrangler Direct Upload. The API Worker is deployed separately. A Cloudflare Worker Route sends only `/api/*` to the API Worker; all other paths continue to the Pages origin. This preserves the same-origin cookies and WebSocket URL already used by the frontend.

## 1. Neon database

A dedicated Neon project named `kotacet-fless` is used for this deployment.

Add these two connection strings as GitHub Actions secrets:

| Secret | Value |
| --- | --- |
| `NEON_DATABASE_URL` | Neon pooled connection string for the runtime Worker |
| `NEON_DATABASE_URL_UNPOOLED` | Neon direct (non-pooled) connection string for schema migrations |

Use the pooled URL for Worker request traffic. Use the direct URL for Drizzle migrations. Keep both private.

## 2. Cloudflare API token and account ID

Create an API token in the Cloudflare dashboard. Grant only the permissions required for Pages deployment and Worker deployment:

- Account: Cloudflare Pages - Edit
- Account: Workers - Admin (required for the first deployment to create the Worker)
- Zone: Workers Routes - Edit, scoped only to `fless.cc.cd`
- Account: Account Settings - Read

After the first successful Worker deployment, you can replace **Workers - Admin** with **Workers - Edit** scoped to the existing `kotacet-fless-api` Worker. Keep the zone-scoped route permission for future route updates.

Copy the account ID from the Cloudflare dashboard.

Add these GitHub Actions secrets in the private repository under **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Description |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | The scoped Cloudflare API token |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |
| `NEON_DATABASE_URL` | Neon pooled connection string |
| `NEON_DATABASE_URL_UNPOOLED` | Neon direct connection string |
| `BETTER_AUTH_SECRET` | Random secret with at least 32 characters |
| `DISCORD_CLIENT_ID` | Discord OAuth application client ID |
| `DISCORD_CLIENT_SECRET` | Discord OAuth application client secret |

Generate an authentication secret locally:

```sh
openssl rand -base64 48
```

Optional email delivery: add both `RESEND_API_KEY` and `EMAIL_FROM`. Leave both unset to keep the app's existing no-email authentication mode.

Optional Discord sign-in: add both `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET`. Create or open your application in the [Discord Developer Portal](https://discord.com/developers/applications), then add this OAuth2 Redirect URI:

```text
https://fless.cc.cd/api/auth/callback/discord
```

Use the application's OAuth2 client ID and client secret as the two GitHub Actions secrets. The values entered in Neon Console's Managed Auth provider settings are not automatically read by this self-hosted Better Auth instance.

Do not put secrets in repository files, build variables, or commit history.

## 3. First deployment

The `Cloudflare Deploy` workflow runs only after the `CI` workflow succeeds on a push to `main`. It:

1. Checks out the exact commit that passed CI.
2. Applies committed Drizzle migrations using the direct Neon connection.
3. Builds the React/Vite frontend.
4. Creates the Cloudflare Pages project `kotacet-fless` if it does not exist.
5. Deploys `apps/web/dist` to Pages.
6. Deploys the API Worker, its SQLite-backed Durable Object, and the 15-minute cleanup Cron Trigger.

The first successful run should produce:

- `https://kotacet-fless.pages.dev`
- A Worker address on your `workers.dev` subdomain.

The Worker is deployed with `workers_dev` enabled for initial testing. Do not add the production route until the Pages project and its custom domain are ready.

## 4. Domain and API routing

After the first production CI run deploys both services, the workflow automatically:

1. Adds `fless.cc.cd` to the Pages project `kotacet-fless`.
2. Creates the Worker Route `fless.cc.cd/api/*` pointing to `kotacet-fless-api`.
3. Leaves all non-`/api/*` requests on the Pages frontend.

The GitHub token therefore needs **Pages Write** and **Workers Routes Write** permissions in addition to the permissions used by Wrangler. The zone ID is set in the deployment workflow and refers to the active `fless.cc.cd` zone in the same Cloudflare account.

If Cloudflare rejects the custom-domain association, open **Workers & Pages → kotacet-fless → Custom domains** and check its status. Do not create a conflicting DNS record manually; when the domain is managed as a Cloudflare zone in the same account, Pages can create the required DNS record during domain association.

## 6. Verify production

Run these checks after the route is active:

```sh
curl -i https://fless.cc.cd/api/health
curl -i https://fless.cc.cd/api/config
```

Expected health response: JSON with `status: "ok"` and `service: "kotacet-api"`.

Then test in a browser:

1. Open `https://fless.cc.cd`.
2. Create an account and sign in.
3. Create a channel.
4. Open `/share/<channel-slug>` in a private window and submit a text item.
5. Confirm that the studio queue updates without a full-page refresh.
6. Open `/overlay/<channel-slug>` and test playback.
7. Complete an item and confirm retention cleanup is scheduled.

The API and WebSocket requests both use `/api/*`, so the Worker Route should cover both.

## 7. GitHub Actions after setup

After the secrets are configured, every successful push to `main` triggers deployment automatically. The workflow creates the Pages custom-domain association and Worker API route after both deployments succeed. Pull requests still run CI but do not deploy.

If a deployment fails, inspect the **Cloudflare Deploy** workflow logs first. A missing secret, a missing Pages project permission, a Neon connection issue, or a database migration failure should stop deployment before the new Worker code is published.

## Notes on the free stack

- Pages hosts the static frontend.
- Workers runs the API, Durable Objects, and the scheduled cleanup.
- Neon stores application data.
- GitHub Actions is the CI/CD runner only; it is not a persistent application host.
- Cloudflare and Neon quotas still apply. Monitor usage before opening the instance to a large audience.
