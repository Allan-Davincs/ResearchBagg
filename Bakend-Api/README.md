# ResearchBag API

This is the backend for ResearchBag. It is built with Node.js, TypeScript, and Fastify. Application data is stored in PostgreSQL, either a local PostgreSQL server or Supabase Postgres. Files are stored in three private Cloudflare R2 buckets.

This guide starts from a fresh Windows computer and covers:

1. Installing WSL and Ubuntu
2. Installing Node.js, PostgreSQL, Redis, and Nginx inside Ubuntu
3. Preparing the API environment file
4. Creating the local database
5. Connecting Supabase, Cloudflare R2, Google sign-in, and email
6. Running the API directly
7. Running the API as a systemd service behind Nginx
8. Checking, restarting, and stopping the services
9. Troubleshooting
10. API routes and project structure

Docker is not used.

## How the pieces connect

```text
Mobile app, browser, or future admin portal
        |
        |  http://<server>/api/v1/...
        v
Nginx in Ubuntu (port 80)
        |
        |  forwards to http://127.0.0.1:4000
        v
ResearchBag API (Node.js, port 4000)
        |
        +--> PostgreSQL: local PostgreSQL in Ubuntu, or Supabase Postgres
        +--> Cloudflare R2: bagbox-drafts, published, labs-documents
        +--> Redis: 127.0.0.1:6379, reserved for background jobs
        +--> Resend: verification, password reset, and invitation emails
        +--> Google: verification of Google ID tokens
```

| Address | Purpose |
|---|---|
| `http://localhost/health` | Health check through Nginx |
| `http://localhost/api/v1/...` | API routes through Nginx |
| `http://localhost:4000/health` | Health check directly on the API |
| `http://localhost:4000/api/v1/...` | API routes directly on the API |
| `http://10.0.2.2/api/v1/...` | API through Nginx from the Android emulator |
| `http://<computer-wi-fi-ip>/api/v1/...` | API through Nginx from a phone on the same Wi-Fi |

## Project location

On Windows, the project is:

```text
D:\projects\ResearchBagg
├── Bakend-Api      API source, migrations, environment, and deployment files
├── Mobile-Ui       Expo mobile app
├── Prompts         Product and system requirements
└── mobile_app_design-by-Stich
```

Inside Ubuntu, the same folder is available at:

```text
/mnt/d/projects/ResearchBagg
```

The backend folder name is `Bakend-Api`.

## Backend folder contents

```text
Bakend-Api
├── .env                    Local secrets and configuration. Ignored by git.
├── .env.example            Template that lists every configuration variable.
├── .gitignore
├── package.json
├── tsconfig.json
├── migrations
│   ├── 001_foundation.sql  Tables, roles, and row level security policies
│   └── 002_system_context.sql
├── src
│   ├── server.ts           Starts the API and applies migrations
│   ├── app.ts              Fastify app, security middleware, and /api/v1 routes
│   ├── config/env.ts       Validates environment variables and checks secrets
│   ├── db                  Database connection and migrations
│   ├── modules             auth, profiles, research, files, members, engagement, labs, notifications, admin, internal
│   ├── shared              Errors, encryption, email, audit log, file scanning
│   ├── storage             Cloudflare R2 and local file storage
│   └── scripts/bootstrap-admin.ts
├── deploy
│   ├── setup-wsl.sh
│   ├── check-wsl.sh
│   ├── nginx/researchbag.conf
│   └── systemd/researchbag-api.service
├── test/api.test.ts
├── dist                    Compiled JavaScript created by npm run build
└── README.md
```

## 1. Install WSL and Ubuntu

Open PowerShell as Administrator and run:

```powershell
wsl --install -d Ubuntu
```

Restart Windows if requested. Open Ubuntu and create a Linux username and password when asked.

Check the installation from PowerShell:

```powershell
wsl --status
wsl -l -v
```

Ubuntu should be listed with version `2`.

Check that systemd is running inside Ubuntu:

```powershell
wsl -d Ubuntu -- ps -p 1 -o comm=
```

The result should be `systemd`. systemd runs Nginx, PostgreSQL, Redis, and the API as services.

Open an Ubuntu shell:

```powershell
wsl -d Ubuntu
```

Commands that change system services need administrator rights. Inside Ubuntu, prefix them with `sudo`. From PowerShell, you can run a command as root with:

```powershell
wsl -d Ubuntu -u root -- <command>
```

## 2. Install the required software in Ubuntu

Run these commands inside Ubuntu.

### Update packages

```bash
sudo apt update
sudo apt upgrade -y
```

### Install Node.js 22

The API requires Node.js 22 or newer.

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v
npm -v
```

`node -v` should show `v22` or newer.

### Install PostgreSQL

```bash
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql
sudo systemctl status postgresql --no-pager
psql --version
```

PostgreSQL 16 listens on `127.0.0.1:5432`.

### Install Redis

```bash
sudo apt install -y redis-server
sudo systemctl enable --now redis-server
redis-cli ping
```

Redis should answer:

```text
PONG
```

Redis listens only on `127.0.0.1:6379` and `::1:6379`, so it is not reachable from other computers.

The API stores `REDIS_URL=redis://127.0.0.1:6379`. Background jobs currently run inside the API process because `JOBS_DRIVER=inline`. Redis is ready for BullMQ jobs when `JOBS_DRIVER` is changed to `bullmq` and that job runner is added.

### Install Nginx

```bash
sudo apt install -y nginx
sudo systemctl enable --now nginx
nginx -v
curl -I http://localhost
```

### Install supporting tools

```bash
sudo apt install -y curl openssl git
```

## 3. Install the API dependencies

Inside Ubuntu:

```bash
cd /mnt/d/projects/ResearchBagg/Bakend-Api
npm install
```

## 4. Prepare `Bakend-Api/.env`

If `.env` does not exist, copy the example:

```bash
cd /mnt/d/projects/ResearchBagg/Bakend-Api
cp .env.example .env
```

`.env` is ignored by git. Keep passwords, API keys, and signing secrets in this file.

### Signing secrets

Each signing secret has its own purpose and must have a different value. Each value must be at least 32 characters. Generate one value with:

```bash
openssl rand -base64 48
```

For the encryption key, generate 32 bytes:

```bash
openssl rand -base64 32
```

| Variable | Purpose |
|---|---|
| `ACCESS_TOKEN_SECRET` | Signs short-lived user access tokens |
| `REFRESH_TOKEN_SECRET` | Hashes refresh tokens stored for sessions |
| `EMAIL_VERIFICATION_SECRET` | Signs email verification codes and their stored hashes |
| `PASSWORD_RESET_SECRET` | Signs password reset tokens |
| `INVITATION_TOKEN_SECRET` | Signs contributor invitation tokens |
| `FILE_URL_SIGNING_SECRET` | Signs short-lived URLs for files stored by local storage |
| `GOOGLE_STATE_SECRET` | Signs Google sign-in handoff tokens |
| `INTERNAL_SERVICE_TOKEN_AUTH` | Authenticates the auth service on internal routes |
| `INTERNAL_SERVICE_TOKEN_RESEARCH` | Authenticates the research service on internal routes |
| `INTERNAL_SERVICE_TOKEN_FILES` | Authenticates the files service on internal routes |
| `INTERNAL_SERVICE_TOKEN_LABS` | Authenticates the Labs service on internal routes |
| `INTERNAL_SERVICE_TOKEN_NOTIFICATIONS` | Authenticates the notifications service on internal routes |
| `INTERNAL_SERVICE_TOKEN_MODERATION` | Authenticates the moderation service on internal routes |
| `INTERNAL_SERVICE_TOKEN_ADMIN` | Authenticates the admin service on internal routes |
| `AUDIT_LOG_SECRET` | Hashes audit log entries so changes can be detected |
| `PRIVACY_HASH_SECRET` | Hashes IP addresses and similar identifiers |
| `DATA_ENCRYPTION_KEY` | Encrypts sensitive stored values |

In production, the API refuses to start if a signing secret still contains `replace-with-`, or if two signing secrets have the same value.

### Runtime settings

| Variable | Local value | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | Use `production` on a public server |
| `HOST` | `0.0.0.0` | Network interfaces on which the API listens |
| `PORT` | `4000` | API port |
| `API_PUBLIC_URL` | `http://localhost` | Public address used in signed local file links. Through Nginx this is port 80 |
| `APP_PUBLIC_URL` | `researchbag://` | Mobile app link scheme |
| `WEB_PUBLIC_URL` | `http://localhost:8081` | Browser web app address |
| `ADMIN_PUBLIC_URL` | `http://localhost:3001` | Admin portal address |
| `CORS_ORIGINS` | `http://localhost:8081,http://localhost:3001` | Browser origins allowed to call the API |
| `LOG_LEVEL` | `info` | Log detail |
| `TRUST_PROXY` | `true` | Trusts the client address forwarded by Nginx |

### Other settings

| Variable | Purpose |
|---|---|
| `DATABASE_POOL_MAX` | Maximum database connections |
| `ACCESS_TOKEN_TTL_SECONDS` | Access token lifetime |
| `REFRESH_TOKEN_TTL_SECONDS` | Refresh token lifetime |
| `EMAIL_VERIFICATION_TTL_SECONDS` | Verification code lifetime |
| `PASSWORD_RESET_TTL_SECONDS` | Password reset link lifetime |
| `INVITATION_TTL_SECONDS` | Invitation lifetime |
| `FILE_URL_TTL_SECONDS` | Signed file link lifetime |
| `UPLOAD_URL_TTL_SECONDS` | Signed upload link lifetime |
| `MAX_UPLOAD_BYTES` | Maximum upload size, 50 MB by default |
| `MAX_AVATAR_BYTES` | Maximum profile photo size |
| `LOCAL_STORAGE_DIR` | Folder used when `STORAGE_DRIVER=local` |
| `EXPO_PUSH_ENABLED`, `EXPO_ACCESS_TOKEN` | Expo push notifications |
| `CLAMAV_ENABLED`, `CLAMAV_HOST`, `CLAMAV_PORT` | Optional file virus scanning |
| `LABS_OPENALEX_ENABLED`, `LABS_OPENALEX_MAILTO`, `LABS_WORLD_BANK_ENABLED` | External Labs sources |
| `LABS_REQUEST_TIMEOUT_MS`, `LABS_CACHE_TTL_SECONDS` | External Labs request limits and caching |
| `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW` | General request limit |
| `AUTH_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW` | Sign-in and sign-up request limit |
| `INVITATIONS_PER_USER_PER_DAY` | Invitation limit |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | First administrator account |

## 5. Create the local PostgreSQL database

Use this section to run the API with PostgreSQL installed in Ubuntu. To use Supabase instead, follow the Supabase section below.

Inside Ubuntu, create a password for the database user:

```bash
DB_PASSWORD="$(openssl rand -hex 24)"
```

Create the user and allow it to create roles. The migrations create the `researchbag_api` role used by row level security, so the user needs `CREATEROLE`.

```bash
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE ROLE researchbag LOGIN CREATEROLE PASSWORD '$DB_PASSWORD';"
```

If the user already exists, grant the permission:

```bash
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "ALTER ROLE researchbag LOGIN CREATEROLE;"
```

Create the database owned by that user:

```bash
sudo -u postgres createdb -O researchbag researchbag
```

Check that the user can connect:

```bash
PGPASSWORD="$DB_PASSWORD" psql -h 127.0.0.1 -U researchbag -d researchbag -c "select current_database(), current_user;"
```

Put the connection in `Bakend-Api/.env`, replacing `<password>` with the password you generated:

```env
DATABASE_URL=postgresql://researchbag:<password>@127.0.0.1:5432/researchbag
DATABASE_SSL=false
```

List the databases:

```bash
sudo -u postgres psql -Atc "select datname from pg_database order by 1;"
```

## 6. Connect Supabase Postgres

Use this section when Supabase hosts the database.

1. Sign in to [Supabase](https://supabase.com/dashboard) and open the ResearchBag project.
2. Open **Project Settings → Database**.
3. Copy the connection string. The **Session pooler** connection string is suitable for a long-running API server.
4. Replace the password placeholder in the connection string with the database password.
5. Open **Project Settings → API** to find the project URL and API keys.
6. Put the values in `Bakend-Api/.env`:

   ```env
   DATABASE_URL=postgresql://postgres.<project-ref>:<database-password>@<pooler-host>:5432/postgres
   DATABASE_SSL=true
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_ANON_KEY=<supabase-anon-key>
   SUPABASE_SERVICE_ROLE_KEY=<supabase-service-role-key>
   SUPABASE_JWT_SECRET=<supabase-jwt-secret>
   ```

7. The database user must be allowed to create roles, because the migrations create `researchbag_api`, `anon`, and `authenticated` when they do not exist.
8. If the database password contains characters such as `@`, `:`, `/`, `#`, or `%`, encode those characters in the connection string.

The API reads and writes application data through `DATABASE_URL`.

Apply migrations manually if you want to prepare the database before starting the API:

```bash
cd /mnt/d/projects/ResearchBagg/Bakend-Api
npm run migrate
```

The API also applies pending migrations each time it starts.

## 7. Connect Cloudflare R2

The API uses three private buckets:

| Variable | Bucket | Purpose |
|---|---|---|
| `R2_BUCKET_DRAFTS` | `bagbox-drafts` | Private BagBox draft files |
| `R2_BUCKET_PUBLISHED` | `published` | Files of published ResearchBag research, served through short-lived signed URLs |
| `R2_BUCKET_LABS` | `labs-documents` | Documents and datasets published into Labs by administrators and Labs editors |

1. Sign in to the [Cloudflare dashboard](https://dash.cloudflare.com/).
2. Open **R2 Object Storage**.
3. Create the buckets `bagbox-drafts`, `published`, and `labs-documents`. Keep them private.
4. Copy the **Account ID** shown on the R2 overview page.
5. Open **Manage R2 API Tokens** and create a token with **Object Read & Write** permission for the three buckets.
6. Copy the **Access Key ID** and **Secret Access Key**. The secret is shown once.
7. Put the values in `Bakend-Api/.env`:

   ```env
   STORAGE_DRIVER=r2
   R2_ACCOUNT_ID=<cloudflare-account-id>
   R2_ACCESS_KEY_ID=<r2-access-key-id>
   R2_SECRET_ACCESS_KEY=<r2-secret-access-key>
   R2_ENDPOINT=https://<cloudflare-account-id>.r2.cloudflarestorage.com
   R2_BUCKET_DRAFTS=bagbox-drafts
   R2_BUCKET_PUBLISHED=published
   R2_BUCKET_LABS=labs-documents
   ```

Uploads go directly from the app to R2 through a short-lived signed upload URL. Downloads and PDF viewing use short-lived signed URLs created by the API.

### Local file storage for development

To develop without R2:

```env
STORAGE_DRIVER=local
LOCAL_STORAGE_DIR=./storage
API_PUBLIC_URL=http://localhost
```

Files are stored in `Bakend-Api/storage`. The API serves them through signed links under `/api/v1/storage/local`. The links use `API_PUBLIC_URL`, so that value must be an address the app can reach. For a phone, use the computer's Wi-Fi address, for example `http://192.168.1.19`.

`STORAGE_DRIVER=local` is allowed only outside production.

## 8. Connect Google sign-in

The mobile app obtains a Google ID token and sends it to:

```text
POST /api/v1/auth/google
```

The API verifies that token with Google and accepts it when its audience matches one of the configured client IDs. Google must return a verified email address. The Supabase **Sign in with Google** provider is not required for this flow.

### Create the Google OAuth clients

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select the ResearchBag project.
3. Open **Google Auth Platform** and configure the consent screen:
   - App name: `ResearchBag`
   - User support email: your email
   - Scopes: `openid`, `email`, and `profile`
   - While publishing status is **Testing**, add the Google accounts used for testing.
4. Open **Clients** and create a **Web application** client named `ResearchBag Web`.
   - Add `http://localhost:8081` under **Authorized JavaScript origins** for Expo web development.
   - Copy its client ID and client secret.
5. Create an **Android** client named `ResearchBag Android`.
   - Package name: `tz.researchbag.app`
   - SHA-1 certificate fingerprint: the fingerprint of the certificate that signs the Android build.
6. Create an **iOS** client if the app will be tested on iPhone. Use the iOS bundle identifier of the app.

### Get the Android SHA-1 fingerprint

The fingerprint depends on the certificate used to sign the installed Android app.

**Windows debug keystore**

```powershell
& "D:\AndroidStudio\jbr\bin\keytool.exe" -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android
```

Copy the value on the `SHA1:` line. On this computer, the debug keystore fingerprint is:

```text
96:7D:FA:EF:4D:04:CA:75:02:27:A2:9E:EE:BB:0C:EF:F5:FE:51:35
```

**EAS build**

```powershell
cd D:\projects\ResearchBagg\Mobile-Ui
npx eas-cli credentials -p android
```

Open the keystore for the build profile and copy its SHA-1 fingerprint.

**Google Play**

In Google Play Console, open **Test and release → App integrity → App signing**, and copy the SHA-1 fingerprint of the **App signing key certificate**.

**Expo Go**

Expo Go uses Expo's own package and signing certificate. Use a development build with package name `tz.researchbag.app` for Android Google sign-in.

If debug and release builds use different certificates, create an Android OAuth client for each fingerprint.

### Save the Google values

In `Bakend-Api/.env`:

```env
GOOGLE_OAUTH_ENABLED=true
GOOGLE_WEB_CLIENT_ID=<web-client-id>.apps.googleusercontent.com
GOOGLE_ANDROID_CLIENT_ID=<android-client-id>.apps.googleusercontent.com
GOOGLE_IOS_CLIENT_ID=<ios-client-id>.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=<web-client-secret>
```

In `Mobile-Ui/.env`:

```env
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web-client-id>.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=<android-client-id>.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<ios-client-id>.apps.googleusercontent.com
```

Leave an unused iOS client ID empty. Keep the client secret only in `Bakend-Api/.env`.

### Supabase Google provider settings

If you enable **Sign in with Google** in Supabase:

| Supabase field | Value |
|---|---|
| Client IDs | Web, Android, and iOS client IDs separated by commas |
| Client Secret | Web client secret |
| Skip nonce checks | Off, unless iOS sign-in fails because of the nonce |
| Allow users without an email | Off, because the API requires a verified email |
| Callback URL | `https://<project-ref>.supabase.co/auth/v1/callback` |

Add that callback URL to the Google web client's **Authorized redirect URIs** only when sign-in goes through Supabase Auth.

## 9. Connect email with Resend

The API sends verification codes, password reset links, and contributor invitations by email.

1. Create a [Resend](https://resend.com/) account.
2. Add and verify the sending domain.
3. Create an API key.
4. Put the values in `Bakend-Api/.env`:

   ```env
   EMAIL_DRIVER=resend
   RESEND_API_KEY=<resend-api-key>
   EMAIL_FROM=ResearchBag <no-reply@your-verified-domain>
   ```

For local development without Resend:

```env
NODE_ENV=development
EMAIL_DRIVER=log
```

In development, emails are printed in the API output, including verification codes. Read them with:

```bash
sudo journalctl -u researchbag-api -f
```

If the API runs with `npm run dev`, the emails appear in that terminal.

`EMAIL_DRIVER=log` is allowed only outside production.

## 10. Run database migrations

Inside Ubuntu:

```bash
cd /mnt/d/projects/ResearchBagg/Bakend-Api
npm run migrate
```

Successful output lists the applied migrations, or says `Database is up to date.`

Check the tables:

```bash
sudo -u postgres psql -d researchbag -c "\dt"
```

For Supabase, check the tables in the Supabase **Table Editor**.

## 11. Run the API directly

Use this mode while developing. It reloads when source files change.

Inside Ubuntu:

```bash
cd /mnt/d/projects/ResearchBagg/Bakend-Api
npm run dev
```

In another terminal, check:

```bash
curl http://localhost:4000/health
curl "http://localhost:4000/api/v1/research?limit=1"
```

Stop it with `Ctrl+C`.

To run the compiled API directly:

```bash
npm run build
npm start
```

## 12. Configure Nginx

Nginx listens on port 80 and forwards API requests to port 4000.

The configuration is stored in `deploy/nginx/researchbag.conf`:

```nginx
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    client_max_body_size 55m;

    location /api/v1/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
        proxy_request_buffering off;
    }

    location = /health {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        return 404;
    }
}
```

`proxy_pass http://127.0.0.1:4000;` keeps the original request path, so `/api/v1/auth/login` reaches the API as `/api/v1/auth/login`.

Install it inside Ubuntu:

```bash
sudo cp /mnt/d/projects/ResearchBagg/Bakend-Api/deploy/nginx/researchbag.conf /etc/nginx/sites-available/researchbag
sudo ln -sfn /etc/nginx/sites-available/researchbag /etc/nginx/sites-enabled/researchbag
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

`nginx -t` should report that the syntax is ok and the test is successful.

Check enabled sites:

```bash
ls -la /etc/nginx/sites-enabled
```

Set these values in `.env` when Nginx is in front of the API:

```env
API_PUBLIC_URL=http://localhost
TRUST_PROXY=true
```

## 13. Run the API as a systemd service

The service definition is `deploy/systemd/researchbag-api.service`:

```ini
[Unit]
Description=ResearchBag API
After=network.target postgresql.service redis-server.service
Wants=postgresql.service redis-server.service

[Service]
Type=simple
User=davincs
Group=davincs
WorkingDirectory=/mnt/d/projects/ResearchBagg/Bakend-Api
Environment=NODE_ENV=development
EnvironmentFile=/mnt/d/projects/ResearchBagg/Bakend-Api/.env
ExecStart=/usr/bin/node dist/server.js
Restart=on-failure
RestartSec=5
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

If the Ubuntu username is different from `davincs`, change `User` and `Group`. If the project is in another folder, change `WorkingDirectory` and `EnvironmentFile`.

Build the API:

```bash
cd /mnt/d/projects/ResearchBagg/Bakend-Api
npm run build
```

Install and start the service:

```bash
sudo cp /mnt/d/projects/ResearchBagg/Bakend-Api/deploy/systemd/researchbag-api.service /etc/systemd/system/researchbag-api.service
sudo systemctl daemon-reload
sudo systemctl enable researchbag-api
sudo systemctl start researchbag-api
sudo systemctl status researchbag-api --no-pager
```

`enable` starts the service automatically when Ubuntu starts. To keep it from starting automatically:

```bash
sudo systemctl disable researchbag-api
```

Startup reads files from `/mnt/d`, so it can take about a minute before the log shows `Server listening`.

### Automated setup

`deploy/setup-wsl.sh` performs the local database creation, `CREATEROLE` permission, Nginx installation, build, and service installation. It writes the local database connection to `.env` only when `DATABASE_URL` is empty or contains a placeholder.

```powershell
wsl -d Ubuntu -u root -- bash /mnt/d/projects/ResearchBagg/Bakend-Api/deploy/setup-wsl.sh
```

The script also enables automatic startup of `researchbag-api`, PostgreSQL, Redis, and Nginx.

## 14. Check that everything is connected

From PowerShell:

```powershell
curl.exe http://localhost/health
curl.exe http://localhost:4000/health
curl.exe "http://localhost/api/v1/research?limit=1"
```

Expected health response:

```json
{"status":"ok","service":"researchbag-api"}
```

Expected research response when no papers are published:

```json
{"items":[],"nextCursor":null}
```

Check services and Redis inside Ubuntu:

```bash
systemctl is-active researchbag-api nginx postgresql redis-server
redis-cli ping
sudo ss -ltnp
```

Show status, logs, tables, and health checks together:

```powershell
wsl -d Ubuntu -u root -- bash /mnt/d/projects/ResearchBagg/Bakend-Api/deploy/check-wsl.sh
```

Follow the API log:

```powershell
wsl -d Ubuntu -u root -- journalctl -u researchbag-api -f
```

## 15. Allow a phone to connect

Find the Windows Wi-Fi address:

```powershell
Get-NetIPAddress -AddressFamily IPv4 | Where-Object InterfaceAlias -eq 'Wi-Fi'
```

On the phone, connected to the same Wi-Fi, open:

```text
http://<computer-wi-fi-ip>/health
```

If the page does not load, allow inbound TCP port 80 in Windows Firewall. In PowerShell opened as Administrator:

```powershell
New-NetFirewallRule -DisplayName "ResearchBag Nginx" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
```

WSL 2 normally forwards `localhost` connections from Windows to Ubuntu. Access from another device can also depend on the WSL networking mode. If the firewall rule is present and the phone still cannot connect, check the WSL networking configuration in `%UserProfile%\.wslconfig`.

## 16. Restart, reload, and stop

### Start everything

```powershell
wsl -d Ubuntu -u root -- systemctl start postgresql redis-server nginx researchbag-api
```

### Restart after changing API code

```powershell
wsl -d Ubuntu -- bash -lc "cd /mnt/d/projects/ResearchBagg/Bakend-Api && npm run build"
wsl -d Ubuntu -u root -- systemctl restart researchbag-api
```

### Restart after changing `.env`

```powershell
wsl -d Ubuntu -u root -- systemctl restart researchbag-api
```

### Reload after changing the Nginx configuration

```powershell
wsl -d Ubuntu -u root -- cp /mnt/d/projects/ResearchBagg/Bakend-Api/deploy/nginx/researchbag.conf /etc/nginx/sites-available/researchbag
wsl -d Ubuntu -u root -- nginx -t
wsl -d Ubuntu -u root -- systemctl reload nginx
```

### Stop the API and Nginx

```powershell
wsl -d Ubuntu -u root -- systemctl stop researchbag-api nginx
```

### Stop Redis and PostgreSQL

```powershell
wsl -d Ubuntu -u root -- systemctl stop redis-server postgresql
```

The local PostgreSQL server can contain databases used by other projects. Stopping it stops access to those databases too.

### Shut down WSL completely

From PowerShell:

```powershell
wsl --shutdown
```

## 17. Create the first administrator

In `Bakend-Api/.env`:

```env
BOOTSTRAP_ADMIN_EMAIL=admin@example.com
BOOTSTRAP_ADMIN_PASSWORD=<password-with-at-least-12-characters>
```

Inside Ubuntu:

```bash
cd /mnt/d/projects/ResearchBagg/Bakend-Api
npm run bootstrap-admin
```

The command creates the account if needed and grants the `admin`, `moderator`, and `labs_editor` staff roles. Remove the bootstrap password from `.env` afterward.

## 18. Production on a VPS

The same Ubuntu setup can run on a VPS without Docker.

1. Install Node.js 22, Nginx, Redis, and PostgreSQL if the database is hosted on the VPS.
2. Copy the API to the server, for example `/opt/researchbag/Bakend-Api`.
3. Create `/opt/researchbag/Bakend-Api/.env` with production values.
4. Update `WorkingDirectory`, `EnvironmentFile`, `User`, and `Group` in the systemd service.
5. Point a domain name to the VPS.
6. Set `server_name` in the Nginx configuration to that domain.
7. Enable HTTPS with a certificate, for example using Certbot.
8. Open ports 80 and 443 in the server firewall. Keep ports 4000, 5432, and 6379 closed to the internet.

Production settings:

```env
NODE_ENV=production
API_PUBLIC_URL=https://api.your-domain.com
TRUST_PROXY=true
STORAGE_DRIVER=r2
EMAIL_DRIVER=resend
DATABASE_SSL=true
```

In production, the API requires `DATABASE_URL`, R2 credentials when `STORAGE_DRIVER=r2`, and unique signing secrets without placeholders. It rejects local file storage and logged email.

Set the mobile app's `EXPO_PUBLIC_API_URL` to `https://api.your-domain.com/api/v1`.

## API routes

All routes below except `/health` start with `/api/v1`.

### Health

| Method | Path | Access |
|---|---|---|
| GET | `/health` | Public |

### Authentication

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/auth/sign-up` | Create an account and send a verification code |
| POST | `/api/v1/auth/verify-email` | Verify the email with the 6-digit code |
| POST | `/api/v1/auth/resend-verification` | Send a new verification code |
| POST | `/api/v1/auth/login` | Sign in with email or username and password |
| POST | `/api/v1/auth/google` | Sign in or sign up with a Google ID token |
| POST | `/api/v1/auth/refresh` | Exchange a refresh token for new tokens |
| POST | `/api/v1/auth/logout` | End the session |
| POST | `/api/v1/auth/forgot-password` | Request a password reset email |
| POST | `/api/v1/auth/reset-password` | Set a new password with a reset token |
| POST | `/api/v1/auth/change-password` | Change the password while signed in |
| DELETE | `/api/v1/auth/account` | Delete the account |
| GET | `/api/v1/auth/me` | Read the signed-in user |

### Profiles

| Method | Path | Purpose |
|---|---|---|
| PATCH | `/api/v1/profiles/me` | Update the signed-in user's profile |
| POST | `/api/v1/profiles/me/photo` | Request a profile photo upload URL |
| POST | `/api/v1/profiles/me/photo/:photoId/complete` | Finish the profile photo upload |
| GET | `/api/v1/profiles/:id` | Read a public author profile |
| GET | `/api/v1/users/search` | Search users to invite |

### Published research and drafts

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/fields` | List research fields |
| GET | `/api/v1/research` | List published research |
| GET | `/api/v1/research/:id` | Read published research |
| GET | `/api/v1/drafts` | List the user's drafts |
| POST | `/api/v1/drafts` | Create a draft |
| GET | `/api/v1/drafts/:id` | Read a draft |
| PATCH | `/api/v1/drafts/:id` | Update a draft |
| DELETE | `/api/v1/drafts/:id` | Delete a draft |
| GET | `/api/v1/drafts/:id/readiness` | Read the publishing checklist |
| GET | `/api/v1/drafts/:id/activity` | Read draft activity |
| POST | `/api/v1/drafts/:id/publish` | Publish a draft |
| POST | `/api/v1/research/:id/unpublish` | Unpublish research |
| POST | `/api/v1/drafts/:id/sources` | Add a Labs source to a draft |
| DELETE | `/api/v1/drafts/:id/sources/:labsItemId` | Remove a Labs source |

### Files

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/drafts/:id/files/upload-url` | Request an upload URL |
| POST | `/api/v1/drafts/:id/files/:fileId/complete` | Confirm an uploaded file |
| DELETE | `/api/v1/drafts/:id/files/:fileId` | Delete a draft file |
| GET | `/api/v1/drafts/:id/files/:fileId/url` | Get a link to a draft file |
| GET | `/api/v1/research/:id/files/:fileId/view` | Get a link for reading a published PDF |
| POST | `/api/v1/research/:id/files/:fileId/download` | Get a download link. Requires sign-in |
| GET, PUT | `/api/v1/storage/local` | Signed local file access when `STORAGE_DRIVER=local` |

### Contributors and invitations

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/drafts/:id/members` | List contributors |
| POST | `/api/v1/drafts/:id/invitations` | Invite a contributor |
| GET | `/api/v1/invitations` | List sent and received invitations |
| POST | `/api/v1/invitations/:id/accept` | Accept an invitation |
| POST | `/api/v1/invitations/:id/decline` | Decline an invitation |
| POST | `/api/v1/invitations/accept-token` | Accept an invitation from an email link |
| POST | `/api/v1/invitations/:id/revoke` | Revoke an invitation |
| PATCH | `/api/v1/drafts/:id/members/:userId` | Change contributor permissions |
| DELETE | `/api/v1/drafts/:id/members/:userId` | Remove a contributor |
| POST | `/api/v1/drafts/:id/credit` | Accept or decline author credit |
| POST | `/api/v1/drafts/:id/transfer-ownership` | Transfer draft ownership |

### Comments, saves, and reports

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/research/:id/comments` | List comments |
| POST | `/api/v1/research/:id/comments` | Add a comment or reply |
| DELETE | `/api/v1/comments/:id` | Delete a comment |
| POST | `/api/v1/comments/:id/like` | Like or unlike a comment |
| PUT | `/api/v1/bookmarks/:type/:id` | Save research or a Labs item |
| DELETE | `/api/v1/bookmarks/:type/:id` | Remove a saved item |
| GET | `/api/v1/bookmarks` | List saved items |
| POST | `/api/v1/reports` | Report content |

### Labs

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/labs/sources` | List Labs sources |
| GET | `/api/v1/labs/items` | List or search Labs items |
| GET | `/api/v1/labs/items/:id` | Read a Labs item |
| GET | `/api/v1/labs/items/:id/files/:fileId/download` | Download a Labs file |

### Notifications

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/notifications` | List notifications |
| POST | `/api/v1/notifications/:id/read` | Mark one notification as read |
| POST | `/api/v1/notifications/read-all` | Mark all notifications as read |
| GET | `/api/v1/notifications/preferences` | Read notification preferences |
| PATCH | `/api/v1/notifications/preferences` | Update notification preferences |
| POST | `/api/v1/notifications/push-tokens` | Register a push token |
| DELETE | `/api/v1/notifications/push-tokens` | Remove a push token |

### Administration

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/admin/overview` | Administration overview |
| GET | `/api/v1/admin/reports` | List reports |
| POST | `/api/v1/admin/reports/:id/resolve` | Resolve a report |
| POST | `/api/v1/admin/research/:id/restore` | Restore hidden research |
| GET | `/api/v1/admin/users` | List users |
| POST | `/api/v1/admin/users/:id/staff-roles` | Grant a staff role |
| DELETE | `/api/v1/admin/users/:id/staff-roles/:role` | Remove a staff role |
| POST | `/api/v1/admin/users/:id/status` | Change account status |
| GET | `/api/v1/admin/audit-log` | Read the audit log |
| GET | `/api/v1/admin/labs/items` | List Labs items for administration |
| POST | `/api/v1/admin/labs/items` | Create a Labs item |
| PATCH | `/api/v1/admin/labs/items/:id` | Update a Labs item |
| POST | `/api/v1/admin/labs/items/:id/files/upload-url` | Request a Labs document upload URL |
| POST | `/api/v1/admin/labs/items/:id/files/:fileId/complete` | Confirm a Labs document upload |
| POST | `/api/v1/admin/labs/items/:id/publish` | Publish a Labs item |
| POST | `/api/v1/admin/labs/sources` | Add a Labs source |

### Internal services

These routes require the headers `x-service-name` and `x-service-token`. The token must match the `INTERNAL_SERVICE_TOKEN_*` value for that service.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/internal/events` | Read unpublished outbox events |
| POST | `/api/v1/internal/events/ack` | Mark outbox events as published |
| GET | `/api/v1/internal/research/:id` | Read research for another service |

Authenticated requests send:

```text
Authorization: Bearer <access-token>
```

Errors use this format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Description of the error.",
    "details": null
  }
}
```

## Troubleshooting

| Problem | How to check | Fix |
|---|---|---|
| Nginx returns `502 Bad Gateway` | `systemctl status researchbag-api` and `sudo journalctl -u researchbag-api -n 100 --no-pager` | Start `researchbag-api`. If it stops again, fix the error shown in the log. |
| Nginx is stopped | `systemctl status nginx` | `sudo systemctl start nginx` |
| Log says `permission denied to create role` | Database user permissions | Grant `CREATEROLE` to the local database user: `sudo -u postgres psql -c "ALTER ROLE researchbag CREATEROLE;"`. On Supabase, use a database user allowed to create roles. |
| Log says `DATABASE_URL is required` | `DATABASE_URL` in `.env` | Add the database connection string and restart the API. |
| Log says `password authentication failed` | Database user and password | Correct `DATABASE_URL`. To set a new local password, run `sudo -u postgres psql -c "ALTER ROLE researchbag PASSWORD '<new-password>';"` and update `.env`. |
| Database connection fails with an SSL error | `DATABASE_SSL` | Use `true` for Supabase and `false` for local PostgreSQL. |
| Supabase connection cannot resolve the host | Connection string host | Use the pooler connection string from Supabase. |
| Log says a secret must be different from another secret | Signing secrets | Generate a separate value for each signing secret. |
| Log says a secret still contains the placeholder | Signing secrets in production | Replace placeholder secrets with generated values. |
| API starts slowly | Service log | Wait until the log shows `Server listening`. Files on `/mnt/d` load more slowly from Ubuntu. |
| `/api/v1/...` returns an Nginx `404` page | `ls -la /etc/nginx/sites-enabled` and `sudo nginx -t` | Enable the `researchbag` site and reload Nginx. |
| `/v1/...` returns `404` | Request path | Use `/api/v1/...`. |
| Upload fails with `413 Request Entity Too Large` | File size | Nginx allows 55 MB with `client_max_body_size`. The API limit is `MAX_UPLOAD_BYTES`. |
| PDF upload, viewing, or download fails | R2 settings and buckets | Add R2 credentials, confirm the endpoint, and create the three buckets. For development, `STORAGE_DRIVER=local` can be used. |
| Local file links cannot be opened on a phone | `API_PUBLIC_URL` | Set it to an address the phone can reach, such as `http://<computer-wi-fi-ip>`. |
| Verification email does not arrive | Resend settings and API log | Check the Resend API key and verified sender domain. During development, use `EMAIL_DRIVER=log` and read the code from the log. |
| Google sign-in says it is not configured | Client IDs in both `.env` files | Add the Google client IDs and restart the API and Expo. |
| Google sign-in says Google could not verify the sign-in | Token audience | The client ID used by the app must be listed in the API's Google client ID variables. |
| Google sign-in fails on Android | Android client | Match package `tz.researchbag.app` and the SHA-1 fingerprint of the installed build. |
| Port 4000 is already in use | `sudo ss -ltnp | grep 4000` | Stop the other process, such as `npm run dev`, before starting the service. |
| Port 80 is already in use | `sudo ss -ltnp | grep ':80 '` | Stop the other web server or change the Nginx port. |
| Redis does not answer `PONG` | `systemctl status redis-server` | `sudo systemctl start redis-server` |
| PostgreSQL is stopped | `systemctl status postgresql` | `sudo systemctl start postgresql` |
| Phone cannot reach the API | Phone browser at `http://<computer-wi-fi-ip>/health` | Use the same Wi-Fi network and allow inbound TCP port 80 in Windows Firewall. |
| Browser request is blocked by CORS | `CORS_ORIGINS` | Add the browser app's origin and restart the API. |
| Requests fail with `429` | Rate limits | Wait for the limit window to pass, or adjust `RATE_LIMIT_MAX` and `AUTH_RATE_LIMIT_MAX`. |
| Service file changes have no effect | systemd configuration | Run `sudo systemctl daemon-reload`, then restart the service. |
| WSL services are stopped after Windows restarts | `systemctl is-active ...` | Start the services again, or enable them to start automatically. |

Nginx error log:

```bash
sudo tail -n 100 /var/log/nginx/error.log
```

## Authentication behavior

- Users can sign up with email and password and verify the email with a 6-digit code.
- Users can sign in or sign up with Google.
- Access tokens are short-lived.
- Refresh tokens rotate. Reuse of an old refresh token revokes the user's sessions.

## Database design

The schema uses UUID keys, lookup tables for research statuses, Labs statuses, staff roles, permissions, and storage buckets, JSONB metadata columns, nullable organization links, and soft deletion. Row level security is enabled, and each request runs with the current user set for those policies.

Domain events are written to `outbox_events`, so future microservices can read them through `/api/v1/internal/events`.

## Tests and checks

Inside `Bakend-Api`:

```bash
npm test
npm run typecheck
npm run build
```

The tests use an embedded PostgreSQL database and do not need the local PostgreSQL server or external services.
