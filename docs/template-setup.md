# First run after using the Kotacet template

This guide is for a new repository created from Kotacet. It assumes the new repository is the deployment you control; it does not connect to or reuse the original Kotacet maintainer's database, email provider, domain, or hosting account.

## 1. Create your repository

On the Kotacet GitHub repository, choose **Use this template → Create a new repository**. Choose the owner, repository name, visibility, and whether to include all branches. The resulting repository is independent of the template source.

After creation:

- Check that the default branch is `main`.
- Open **Actions** and confirm the copied CI workflow is enabled.
- Keep the CI workflow file in `.github/workflows/ci.yml`.
- Update the CI badge in `README.md` to point to your new `OWNER/REPOSITORY` path if you renamed the repository.
- Review the copied GPL-3.0 license and keep its notices with redistributed source.
- Enable private vulnerability reporting in the repository's **Settings → Security** if you want to receive private reports, and keep `SECURITY.md` accurate for your contact process.

The included CI workflow requires no repository secrets. It starts a temporary PostgreSQL service and the self-hosted Docker stack inside GitHub Actions.

## 2. Choose a deployment

The most complete, end-to-end tested deployment in this repository is Docker Compose with PostgreSQL, the Node.js API, and Caddy. Use [the self-hosting guide](self-hosting.md) for deployment, HTTPS reverse-proxy configuration, upgrades, backups, cleanup scheduling, and uninstall steps.

The API also has a Cloudflare Workers entry point and Neon HTTP database driver. Treat that as an advanced integration target: this repository does not include a turnkey Cloudflare Pages-to-Worker same-origin routing configuration. A deployment must route the browser's `/api/*` and WebSocket requests to the API Worker under the same origin (or deliberately adapt the frontend and trusted-origin configuration). Do not assume deploying the static Vite build and Worker separately is sufficient.

## 3. Prepare a private environment

For local development:

```sh
cp .env.example .env
```

For Docker Compose:

```sh
cp .env.docker.example .env.docker
openssl rand -hex 32
```

Generate two different random values. Use one for `POSTGRES_PASSWORD` and another for `BETTER_AUTH_SECRET`. Keep `.env` and `.env.docker` private; both are ignored by Git.

For a public deployment, set `BETTER_AUTH_URL`, `WEB_ORIGIN`, and `TRUSTED_ORIGINS` to the exact canonical HTTPS origin serving the frontend and API. Keep the reverse proxy and application origins aligned.

## 4. Configure Discord sign-in

Discord OAuth is required for the production login screen. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications) and add the callback URI for your canonical app origin:

```text
https://your-domain.example/api/auth/callback/discord
```

Set `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` in the private API environment. The first successful Discord sign-in creates the Kotacet user automatically; users do not need a separate registration form.

Email/password authentication is enabled only in the isolated CI test environment, not in development or production.
## 5. Validate your copy

Before exposing a public instance:

- Let the copied GitHub Actions workflow complete successfully.
- Follow the local setup in [CONTRIBUTING.md](../CONTRIBUTING.md).
- Start the Docker Compose stack, sign in through Discord, then complete a channel/viewer/overlay test.
- Verify the public HTTPS reverse proxy, Discord OAuth callback, cookies, WebSockets, trusted origins, and security headers on your own domain.
- Configure a recurring `pnpm cleanup` job every 15 minutes for self-hosted installations.
- Test database backup and restore before storing data that matters.

CI verifies the application on a temporary localhost stack. It does not verify your DNS, public TLS certificate, mail-domain reputation, provider quotas, production database, backup storage, or hosting account.

## 6. Understand the default boundaries

- Viewers submit without accounts or payments.
- Kotacet stores messages, URLs, moderation records, and channel metadata, not media binaries.
- Optional temporary uploads are relayed to Uguu and expire according to that provider's published policy. Do not upload private or confidential files.
- The self-hosted Node WebSocket hub is in-memory and supports the documented single-API-instance setup, not horizontal scaling.
- Completed/rejected submission rows are removed after their configured retention deadline; database backups and third-party copies are not instantly erased.
- A passing CI run is not a production security review or an uptime guarantee.

Read [Architecture](architecture.md), [Security](security.md), and [Self-hosting](self-hosting.md) before operating a public instance.
