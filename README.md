# Photo Gallery Web Application

A modern photo gallery web application with Flask backend, React frontend, and Docker Compose deployment.

## Features

- Public and private galleries with password protection
- Image uploads with automatic thumbnail generation
- Watermarking support
- Lazy loading for optimal performance
- ZIP downloads of entire galleries
- Admin panel for gallery and image management
- Multiple organizations, each with its own domain, branding, landing page, team and analytics
- Eight public site themes (three light, five dark) with distinct gallery layouts and live hover previews
- Configurable landing banner built from gallery covers, plus portfolio sections and a contact form
- Client proofing: private share links where clients pick and submit their favorites
- Super admin platform for creating, monitoring and managing organizations
- Two-factor authentication for every admin, resettable by super admins
- Themed email notifications sent through a connected Gmail account
- Organization-wide Google Drive sync: every subfolder of a watched folder becomes a private gallery
- Per-organization privacy policy and terms pages (sample templates or custom text) and a contact thank-you page
- Search and sharing ready: per-page titles, descriptions and Open Graph tags, robots.txt, sitemap.xml and a full icon set
- Background worker for image processing, ZIP archives and email, with live activity views
- Responsive Material UI design
- Production-ready deployment with Traefik and Let's Encrypt

## Screenshots

The demo below is seeded with one organization per theme, using public domain (CC0) flower
photographs from [Wikimedia Commons](https://commons.wikimedia.org/).

## Site themes

Each organization picks one of eight looks for its public site (three light, five dark), and any gallery can
override it. Notification emails follow the same theme.

### Neon

Dark and electric with glowing accents. The original look of the app. Galleries use the **uniform grid** layout.

| Landing page | Gallery |
|---|---|
| ![Neon landing page](docs/screenshots/theme-neon-landing.jpg) | ![Neon gallery](docs/screenshots/theme-neon-gallery.jpg) |

### Editorial

Magazine serif headlines, airy whitespace and a Ken Burns banner. Galleries use the **masonry** layout.

| Landing page | Gallery |
|---|---|
| ![Editorial landing page](docs/screenshots/theme-editorial-landing.jpg) | ![Editorial gallery](docs/screenshots/theme-editorial-gallery.jpg) |

### Minimal

Pure white, quiet type and a split banner. Photos first. Galleries use the **tight square grid** layout.

| Landing page | Gallery |
|---|---|
| ![Minimal landing page](docs/screenshots/theme-minimal-landing.jpg) | ![Minimal gallery](docs/screenshots/theme-minimal-gallery.jpg) |

### Cinema

Black canvas, poster type and a mosaic banner of gallery covers. Galleries use the **justified rows** layout.

| Landing page | Gallery |
|---|---|
| ![Cinema landing page](docs/screenshots/theme-cinema-landing.jpg) | ![Cinema gallery](docs/screenshots/theme-cinema-gallery.jpg) |

### Atelier

Warm paper tones and an elegant serif, with photos hung as matted prints. Galleries use the **framed prints** layout.

| Landing page | Gallery |
|---|---|
| ![Atelier landing page](docs/screenshots/theme-atelier-landing.jpg) | ![Atelier gallery](docs/screenshots/theme-atelier-gallery.jpg) |

### Noir (dark)

Monochrome and moody: ivory serif headlines on near-black. Galleries use the **masonry** layout.

| Landing page | Gallery |
|---|---|
| ![Noir (dark) landing page](docs/screenshots/theme-noir-landing.jpg) | ![Noir (dark) gallery](docs/screenshots/theme-noir-gallery.jpg) |

### Midnight (dark)

Deep navy with a periwinkle accent, crisp modern type and rounded tiles. Galleries use the **uniform grid** layout.

| Landing page | Gallery |
|---|---|
| ![Midnight (dark) landing page](docs/screenshots/theme-midnight-landing.jpg) | ![Midnight (dark) gallery](docs/screenshots/theme-midnight-gallery.jpg) |

### Ember (dark)

Candlelit browns, an ember-orange accent and the soft Fraunces serif. Galleries use the **framed prints, hung on a dark wall** layout.

| Landing page | Gallery |
|---|---|
| ![Ember (dark) landing page](docs/screenshots/theme-ember-landing.jpg) | ![Ember (dark) gallery](docs/screenshots/theme-ember-gallery.jpg) |

### Previewing themes

In **Site & branding > Theme**, hovering a theme re-themes a live, scrollable preview of the
organization's actual landing page next to the cards, using its own photos, accent color and content.
Clicking a theme applies it. Super admins get the same preview when picking a theme on an organization's
**Settings** tab, and in the *New organization* wizard, which previews a sample site.

![Hovering a theme card previews it on the live site](docs/screenshots/admin-theme-hover-preview.jpg)

### A full landing page

Banner, featured galleries, collections with category filters, about, services, testimonials and a
contact form. Sections can be reordered and toggled from the admin panel.

<p align="center"><img src="docs/screenshots/landing-full-editorial.jpg" alt="Full Editorial landing page" width="600"></p>

### Locked galleries

Password and email gates show the gallery's cover photo, composed to match the theme.

| Neon | Cinema | Atelier |
|---|---|---|
| ![Neon lock screen](docs/screenshots/lock-neon.jpg) | ![Cinema lock screen](docs/screenshots/lock-cinema.jpg) | ![Atelier lock screen](docs/screenshots/lock-atelier.jpg) |

### On phones

![Editorial landing, Cinema gallery and Atelier lock screen on a phone](docs/screenshots/mobile.jpg)

## Client proofing

Share a watermarked gallery with a private link. The client says who they are, hearts their favorites
(up to an optional limit), adds notes and submits; the photographer sees every client's picks.

| Who's choosing | Picking favorites |
|---|---|
| ![Identity dialog](docs/screenshots/proofing-identity.jpg) | ![Hearting photos](docs/screenshots/proofing-client.jpg) |
| **Review and submit** | **Photographer's view** |
| ![Review drawer](docs/screenshots/proofing-review.jpg) | ![Proofing tab in the gallery editor](docs/screenshots/admin-proofing.jpg) |

## Organization admin

| Dashboard | Galleries |
|---|---|
| ![Organization dashboard](docs/screenshots/admin-dashboard.jpg) | ![Gallery list](docs/screenshots/admin-galleries.jpg) |
| **Site theme** | **Landing page builder** |
| ![Theme picker with live previews](docs/screenshots/admin-site-theme.jpg) | ![Banner and section settings](docs/screenshots/admin-site-landing.jpg) |
| **Portfolio content** | **Gallery settings** |
| ![About, services, testimonials and contact settings](docs/screenshots/admin-site-portfolio.jpg) | ![Gallery settings](docs/screenshots/admin-gallery-settings.jpg) |
| **Inquiries** | **Branded login** |
| ![Inquiries inbox](docs/screenshots/admin-inquiries.jpg) | ![Login page](docs/screenshots/admin-login.jpg) |

## Super admin platform

| Platform overview | Organization comparison |
|---|---|
| ![Cross-organization analytics](docs/screenshots/platform-overview.jpg) | ![Comparison table, storage share and heatmap](docs/screenshots/platform-comparison.jpg) |
| **Organizations** | **New organization wizard** |
| ![Organization list](docs/screenshots/platform-organizations.jpg) | ![Create organization wizard](docs/screenshots/platform-create-org.jpg) |
| **Organization detail** | **Custom domains** |
| ![Organization overview](docs/screenshots/platform-org-detail.jpg) | ![Domain management](docs/screenshots/platform-org-domains.jpg) |

## Technology Stack

### Backend
- Python 3.14.2
- Flask 3.1.2
- SQLAlchemy with MariaDB
- Redis for caching
- Pillow for image processing

### Frontend
- React 19.2.4
- Material UI 7.3.7
- React Router 7.13.0
- Vite 7.3.1

### Infrastructure
- Docker Compose
- Traefik 3.6.7 (reverse proxy with SSL)
- MariaDB 11.8.5
- Redis 7.4

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Just command runner (optional but recommended)

### Setup

1. Clone the repository

2. Copy the environment template and configure:
```bash
cp .env.example .env
```

Edit `.env` and set your values for:
- `DOMAIN`: Your domain name
- `ACME_EMAIL`: Email for Let's Encrypt
- Database passwords
- Redis password
- Flask secret key

3. Start the development environment:
```bash
just dev
```

Or without just:
```bash
docker compose up -d
```

4. Create an admin account:
```bash
just create-admin myusername admin@example.com mypassword
```

5. Access the application:
- Public gallery: http://localhost
- Admin panel: http://localhost/admin

## Available Commands

Using the `justfile`:

- `just dev` - Start development environment
- `just deploy` - Start production behind the shared edge proxy (`just deploy-standalone` with its own Traefik)
- `just stop` - Stop all containers
- `just logs` - Follow all logs
- `just logs-backend` - Follow backend logs
- `just logs-worker` - Follow background worker logs
- `just logs-frontend` - Follow frontend logs
- `just test` - Run backend tests
- `just create-admin <username> <email> <password>` - Create a super admin account
- `just backup` - Backup database and files
- `just restore <sql> <tarball>` - Restore database and files from a backup
- `just clean` - Remove all containers and volumes
- `just rebuild` - Rebuild containers from scratch

## Organizations

One deployment hosts any number of organizations (studios, photographers, clients). Each has its own
public site, logo, favicon, theme, landing banner, admin team and analytics.

- **Super admins** create, edit, suspend and delete organizations, manage every user and see
  cross-organization analytics under *Platform* in the admin panel. They can switch into any
  organization from the sidebar to manage its galleries and site.
- **Organization admins** manage their organization's galleries, site & branding, inquiries and team.
- **Editors** manage galleries only.

### People in several organizations

An account can belong to any number of organizations, with its own role (admin or editor) in each, and
switches between them from the organization picker at the top of the sidebar.

- Super admins manage memberships under **Platform > All users** (edit a user) or an organization's
  **Members** tab, where **Add existing user** gives someone who already has an account a role there.
- To turn a super admin into an organization admin, edit them, switch off *Super admin* and give them
  one or more organizations.
- Removing someone from an organization's team only removes that membership; the account is deleted only
  when it belongs to no other organization. Organization admins can change the role of people who also
  work elsewhere, but only a super admin can change their password, email or status.

### Moving galleries between organizations

A gallery belongs to one organization at a time. Anyone who is an admin of both organizations (or a super
admin) can move it from the gallery's **Settings** tab with *Move to another organization*. Photos,
settings, proofing selections and visitor history move with it; its public address changes to the new
organization's site, so share a new link with clients afterwards.

### How a site is found

1. A custom domain attached to the organization (e.g. `janedoe.photo`), or
2. the path prefix `/o/<slug>` on any domain (e.g. `https://gallery.example.com/o/jane-doe`), otherwise
3. the default organization.

Custom domains are published to Traefik automatically: the backend writes
`organizations.yml` into the shared `traefik-dynamic` volume and Traefik requests a Let's Encrypt
certificate once the domain's DNS points at the server. The `DOMAIN` from `.env` keeps its routes from
the compose labels. In development every host is routed, so `acme.localhost` works without DNS.

### Upgrading an existing installation

Migrations run on startup. The first boot after upgrading turns the existing site settings (heading,
tab title, card aspect ratio, favicon) into a default organization on `DOMAIN`, moves every gallery
into it, and makes every existing admin a super admin.

### Public site themes

Organizations pick one of eight looks, and any gallery can override it: **Neon** (uniform grid),
**Editorial** (masonry), **Minimal** (tight square grid), **Cinema** (justified rows), **Atelier**
(matted prints), and the dark **Noir** (masonry), **Midnight** (uniform grid) and **Ember** (matted
prints on a dark wall). Hovering a theme in the admin previews it live on the organization's site. The landing page has a
configurable banner (slideshow, Ken Burns, split, mosaic) built from gallery cover photos, plus optional
featured, about, services, testimonials and contact sections. Contact form submissions land in the admin
*Inquiries* inbox.

### Client proofing

A gallery can be shared privately with a client through a share link (no password needed) and put in
proofing mode, ideally with a watermark. The client hearts the photos they want, adds notes and submits
the selection; the photographer reviews each client's picks in the gallery's *Proofing* tab and can copy
the filenames for their editing software. A selection limit can be set per gallery.

## Two-factor authentication

Every admin account uses an authenticator app (TOTP). Accounts without it are walked through setup at
their next sign-in: scan a QR code, confirm a code, then save ten single-use recovery codes. After
upgrading, everyone signs in once more and sets it up.

- Codes can't be replayed, and five wrong codes stop the sign-in and email the account owner.
- Admins manage their recovery codes, password and notification settings under *Account* (click your
  name in the sidebar).
- A super admin can reset someone's two-factor from *All users* or an organization's *Members* tab.
  That signs the user out everywhere and they enroll again at next sign-in.

| Setup: why and how | Scan with an authenticator app |
|---|---|
| ![Two-factor setup introduction](docs/screenshots/2fa-setup-intro.jpg) | ![QR code and manual key](docs/screenshots/2fa-setup-scan.jpg) |
| **Save recovery codes** | **Signing in with a code** |
| ![Recovery codes with copy and download](docs/screenshots/2fa-setup-codes.jpg) | ![Six-digit code entry](docs/screenshots/2fa-challenge.jpg) |
| **Account and notification settings** | **Super admin reset** |
| ![Account page](docs/screenshots/admin-account.jpg) | ![Reset two-factor dialog](docs/screenshots/platform-reset-2fa.jpg) |

## Email notifications

A super admin connects a Google account under **Platform > System**; notifications are sent from it
through the Gmail API (send-only permission). One-time setup in Google Cloud Console:

1. Enable the **Gmail API** and the **Google Drive API** for a project, and under *Data Access* add the
   `gmail.send` and `drive.readonly` scopes.
2. Create an **OAuth client ID** of type *Web application*.
3. Add `<PUBLIC_BASE_URL>/api/platform/email/google/callback` as an authorized redirect URI (the System
   page shows the exact value).
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env` and restart.

`SMTP_*` settings are an optional fallback used only while no Google account is connected. Emails use
the organization's site theme and accent color.

| Security (Neon) | New inquiry (Atelier) | Auto-reply (Cinema) |
|---|---|---|
| ![Two-factor enabled email](docs/screenshots/email-security-neon.jpg) | ![New inquiry email](docs/screenshots/email-inquiry-atelier.jpg) | ![Inquiry auto-reply email](docs/screenshots/email-autoreply-cinema.jpg) |
| **Client selection (Editorial)** | **Client receipt (Editorial)** | |
| ![Proofing selection email](docs/screenshots/email-proofing-editorial.jpg) | ![Proofing receipt email](docs/screenshots/email-receipt-editorial.jpg) | |

| Email | Sent to |
|---|---|
| Two-factor turned on or reset, recovery code used, too many wrong codes | The account owner (always) |
| Password changed, welcome on account creation, role or access changed | The account owner (always) |
| New inquiry (reply goes to the sender) | Organization members with *New inquiries* on |
| Client submitted a proofing selection | The gallery owner and members with *Client selections* on |
| Known visitor downloaded a gallery | Members with *Gallery downloads* on (off by default) |
| Storage at 80% and 100% of quota | Members with *Storage warnings* on |
| Organization suspended or reactivated, domain added | Members with *Organization changes* on |
| Background job failed after its retries | Super admins with *Background failures* on |
| Inquiry auto-reply, proofing selection receipt | The visitor (toggle under *Site & branding > Portfolio*) |

## Importing galleries from Google Drive

Paste a Google Drive folder link in **New gallery > Import from Google Drive**. The folder is checked
right away (title, photo count, size), the gallery is named after the folder, and the photos download in
the background while the gallery page shows progress and fills in. Whoever started the import gets an
email when it finishes. **Import from Google Drive** on a gallery's Photos tab adds a folder to an
existing gallery; photos already there (same file name) are skipped, so re-importing a folder picks up
only what is new.

- The folder must be shared as "Anyone with the link", or with the Google account connected under
  **Platform > System**. That account needs Drive access: reconnect it once after upgrading (the System
  page says when).
- JPEG, PNG, GIF and WebP files directly inside the folder are imported; other files are skipped.
- Imports respect the organization's storage quota.
- `drive.readonly` is a restricted Google scope. It works for internal apps and for the accounts you
  approve; a public, verified app would need Google's security assessment.

### Organization Drive sync

**Drive sync** in the admin sidebar watches one Google Drive folder for the whole organization. Each
subfolder becomes a private gallery named after it, and new photos dropped into those subfolders are
imported on the next check (every 15 minutes by default, configurable from every 2 minutes to daily, or **Sync now**). The
first import shows a live pipeline: folders scanned, galleries created, and per-gallery import progress.

- New galleries start with the organization's **gallery defaults** (visibility, password, downloads,
  email gate, watermark, proofing, an automatic client link, sort, layout, theme and category) and credit
  the organization's **photographer Instagram** (also editable under Site & branding > Brand).
- Deleting a synced gallery marks its folder **do not import**, so it never comes back; the Drive sync
  page lists these folders with an **Import again** button. Photos deleted from a synced gallery are not
  re-imported either.
- Renaming a Drive folder renames its gallery, unless the gallery was renamed in the app.
- Empty subfolders wait until they have photos; photos directly in the watched folder are not imported.
- Disconnecting keeps every gallery and every do-not-import mark.
- The worker checks due folders quietly every minute and only records a sync in Activity when something changed.

## Background worker

The `worker` service runs [python-rq](https://python-rq.org) on the existing Redis. It sends email,
renders thumbnails and watermarked copies after uploads, and builds gallery ZIPs. Archives are rebuilt
shortly after a gallery changes, so most downloads start instantly.

- **Activity** (organization) shows that organization's jobs live, with progress, errors and retry.
- **Platform > System** shows workers, queue depth, email delivery status and every job.
- The gallery editor shows processing progress after an upload.

If the worker is down, uploads still work: images are rendered on first view, and email and ZIP jobs
wait in the queue. Follow it with `just logs-worker`.

| Live processing after an upload | Activity with job details |
|---|---|
| ![Processing banner in the gallery editor](docs/screenshots/jobs-processing-banner.jpg) | ![Activity page with an expanded job](docs/screenshots/jobs-activity-detail.jpg) |
| **Platform system page** | **ZIP build progress for visitors** |
| ![Email delivery, workers, queues and jobs](docs/screenshots/platform-system.jpg) | ![Download button showing build progress](docs/screenshots/zip-progress.jpg) |

## Project Structure

```
gallery/
├── backend/           # Flask API
│   ├── app/
│   │   ├── api/      # API endpoints
│   │   ├── models.py # Database models
│   │   ├── services/ # Business logic
│   │   └── utils/    # Utilities
│   ├── tests/        # Unit and integration tests
│   └── cli.py        # CLI commands
├── frontend/         # React application
│   └── src/
│       ├── components/
│       ├── hooks/
│       └── services/
├── traefik/          # Traefik configuration
├── compose.yml       # Docker services
└── justfile          # Command shortcuts
```

## Development

### Backend Development

The backend uses hot-reload in development mode. Changes to Python files will automatically restart the server.

Run tests:
```bash
just test
```

### Frontend Development

The frontend uses Vite's HMR (Hot Module Replacement). Changes will be reflected immediately.

Access the frontend dev server directly: http://localhost:5173

### Database Access

Connect to the database:
```bash
just shell-db
```

## Production Deployment

1. Configure your domain and SSL in `.env`
2. Remove `compose.override.yml` or rename it
3. Deploy:
```bash
just deploy
```

Traefik will automatically obtain SSL certificates from Let's Encrypt.

On the shared server, the gallery sits behind a shared **edge** Traefik (kept in the gloss-vetting
repo under `deploy/edge`) that serves several apps. `just deploy` uses `compose.edge.yml`, which
skips this project's own Traefik and attaches the backend and frontend to the external `edge`
network. Routes, middlewares and the `letsencrypt` resolver are unchanged, and the edge proxy reuses
this project's `traefik-acme` (certificates) and `traefik-dynamic` (organization domains) volumes.
On a server of its own, `just deploy-standalone` runs the gallery with its own Traefik as before.

## Backup and Restore

Create a backup:
```bash
just backup
```

This creates:
- `backups/backup-YYYYMMDD-HHMMSS.sql` - Database dump
- `backups/backup-YYYYMMDD-HHMMSS.tar.gz` - Gallery files (read from the backend's `/app/data` volume)

Restore from a backup:
```bash
just restore backups/backup-YYYYMMDD-HHMMSS.sql backups/backup-YYYYMMDD-HHMMSS.tar.gz
```

## API Documentation

Public endpoints resolve the organization from the Host header or an `X-Org-Slug` header.

### Public Endpoints

- `GET /api/site` - Organization site configuration and banner slides
- `POST /api/track` - Record a landing page view
- `POST /api/inquiries` - Contact form submission
- `GET /api/galleries` - List public galleries
- `GET /api/galleries/:slug?key=` - Gallery details (`key` redeems a client share link)
- `GET /api/galleries/:slug/preview` - Image ids for card hover previews
- `POST /api/galleries/:slug/authenticate` - Authenticate to private gallery
- `POST /api/galleries/:slug/submit-email` - Submit visitor email
- `GET|PUT /api/galleries/:slug/proofing`, `POST .../proofing/start`, `PUT|DELETE .../proofing/favorites/:image_id`, `POST .../proofing/submit` - Client favorites
- `GET /images/thumbnails/:gallery_id/:image_id?size=small|medium|large|xlarge` - Thumbnail
- `GET /images/cover/:gallery_id?size=` - Gallery cover (shown on lock screens and banners)
- `GET /images/full/:gallery_id/:image_id` - Full image
- `POST /api/galleries/:slug/download` - Request ZIP download
- `GET /api/downloads/:task_id/status` - Check ZIP status
- `GET /api/downloads/:task_id/file` - Download ZIP file

### Admin Endpoints

All admin endpoints require authentication and act on the admin's organization. Super admins
choose the organization with an `X-Org-Context: <id>` header.

- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/context`
- `GET|POST /api/admin/galleries`, `GET|PUT|DELETE /api/admin/galleries/:id`
- `POST|DELETE /api/admin/galleries/:id/share-link` - Client share link
- `GET /api/admin/galleries/:id/proofing`, `POST .../proofing/:selection_id/reopen`, `DELETE .../proofing/:selection_id`
- `POST /api/admin/galleries/:id/images`, `DELETE /api/admin/images/:id`, `PUT /api/admin/images/:id/order`
- `GET|PUT /api/admin/org`, `POST|DELETE /api/admin/org/assets/:kind` - Site, branding, logo/favicon/portrait
- `GET|POST /api/admin/members`, `PUT|DELETE /api/admin/members/:id` - Team
- `GET /api/admin/inquiries`, `PUT|DELETE /api/admin/inquiries/:id`
- `GET /api/admin/analytics?days=&tz=` - Organization analytics
- `GET /api/admin/audit-logs`

### Platform Endpoints (super admin)

- `GET /api/platform/analytics?days=&tz=` - Cross-organization analytics
- `GET|POST /api/platform/organizations`, `GET|PUT|DELETE /api/platform/organizations/:id`
- `GET /api/platform/organizations/:id/analytics`
- `POST /api/platform/organizations/:id/domains`, `PUT|DELETE .../domains/:domain_id`
- `POST|DELETE /api/platform/organizations/:id/assets/:kind`
- `GET|POST /api/platform/users`, `PUT|DELETE /api/platform/users/:id`
- `GET /api/platform/audit-logs?organization_id=`

## License

MIT License
