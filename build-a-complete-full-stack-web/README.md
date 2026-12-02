# CampusFind

CampusFind is a full-stack lost-and-found app for one engineering college. Students can post lost and found items, discover possible matches with AI-assisted ranking, submit claims with private verification details, and track returns. Campus administrators can review claims, verify high-value handovers, manage accounts and listings, and inspect the audit trail.

For a teammate-ready project overview, local setup, demo login details, and a Codex handoff prompt, see [TEAM_HANDOFF.md](TEAM_HANDOFF.md). For the AI demo script and viva talking points, see [DEMO_GUIDE.md](DEMO_GUIDE.md).

## Stack

- **Client:** React 18, Vite, Tailwind CSS, React Router, Axios, Lucide icons
- **API:** Node.js, Express, MVC-style route/controller/model organization
- **Database:** MongoDB and Mongoose
- **AI:** built-in NLP matching engine plus an optional OpenAI-compatible LLM assistant
- **Security:** JWT sessions, bcrypt password hashing, role checks, Helmet, CORS, rate limits, server-side validation, and private-field selection
- **Uploads and email:** local Multer uploads; optional Nodemailer SMTP

## Project structure

```text
campusfind/
├── client/
│   ├── src/components/       # Layout, item cards, route guard, toast
│   ├── src/context/          # Authentication context
│   ├── src/pages/            # Home, browse, auth, post, detail, claim, dashboard, admin
│   ├── src/api.js            # Axios client and upload URL helper
│   └── ...                   # Vite, Tailwind, PostCSS configuration
├── server/
│   ├── src/config/           # MongoDB connection
│   ├── src/controllers/      # Auth, item, claim, notification, admin logic
│   ├── src/middleware/       # JWT, uploads, errors
│   ├── src/models/           # User, Item, Claim, Notification, AuditLog
│   ├── src/services/         # AI matcher and optional LLM draft assistant
│   ├── src/routes/           # REST route definitions
│   └── src/seed.js           # Demo data
└── README.md
```

## Setup

Requirements: Node.js 20+, npm, and MongoDB 6+ (local or hosted).

1. Install the root helper and both applications:

   ```bash
   npm install
   npm run install:all
   ```

2. Configure the server:

   ```bash
   cp .env.example server/.env
   ```

   Set `MONGO_URI`, a long random `JWT_SECRET`, your college email domain in `COLLEGE_EMAIL_DOMAIN` (without `@`), and the handover location in `DROPOFF_LOCATION`. SMTP variables are optional; in-app notifications still work without them. On PowerShell, copy the example with `Copy-Item .env.example server/.env`.

3. Configure the client (optional if using the default local API URL):

   ```bash
   cp client/.env.example client/.env
   ```

4. Create demo data:

   Set `CAMPUSFIND_ADMIN_PASSWORD` in your local environment before running the seed command; the admin password is never stored in the repository.

   ```bash
   npm run seed
   ```

   Seed data clears the CampusFind collections first. Demo student accounts `maya@cmrit.ac.in` and `arjun@cmrit.ac.in` use `Campus123!` (replace the domain with your configured college domain).

   Set up or reset the single demo admin account without deleting listings or student accounts:

   ```bash
   npm run setup-admin --prefix server
   ```

   Before running the command, set `CAMPUSFIND_ADMIN_PASSWORD` in your local environment to the password you want for the admin account. The login email is `admin@cmrit.ac.in` (replace the domain with `COLLEGE_EMAIL_DOMAIN`). Keep the password out of GitHub. Students and admins use the same login page; everyone lands on Lost & Found, and admins also see the Admin link.

5. Start the API and Vite client together:

   ```bash
   npm run dev
   ```

   Client: http://localhost:5173 · API health: http://localhost:5000/api/health

Or run them separately with `npm run dev --prefix server` and `npm run dev --prefix client`.

## Configuration

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | API port | `5000` |
| `MONGO_URI` | MongoDB connection string | required |
| `JWT_SECRET` | JWT signing secret | required |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLIENT_URL` | Allowed browser origin | `http://localhost:5173` |
| `COLLEGE_EMAIL_DOMAIN` | Allowed registration email domain | `cmrit.ac.in` |
| `DROPOFF_LOCATION` | High-value item location | `Campus Security Desk, Main Gate` |
| `MAX_FAILED_CLAIMS` | Rejected attempts allowed per user/item | `3` |
| `AI_API_KEY` | Optional OpenAI-compatible AI key; leave blank for built-in NLP | unset (local NLP) |
| `AI_BASE_URL` | AI provider base URL | `https://api.openai.com/v1` |
| `AI_MODEL` | Optional LLM model name | `gpt-4o-mini` |
| `AI_TIMEOUT_MS` | AI request timeout | `12000` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Optional email transport | unset (email disabled) |
| `EMAIL_FROM` | Sender shown in email | `CampusFind <noreply@cmrit.ac.in>` |

Uploads are saved under `server/uploads` and served from `/uploads`. Use persistent storage or Cloudinary for production deployments. Configure TLS, backups, SMTP, and a production secret before deploying publicly.

## Features

- College email and USN registration, JWT login, student/admin roles
- Sign-in gate before browsing listings or using student features; registration shows the configured college email domain and validates it in both client and API
- Lost/found listing forms with category, location, date, up to three images, and high-value flag
- Private verification question/answer for found items; public item endpoints explicitly exclude both fields
- Browse search, category/type/location/date/status filters, and pagination
- **AI Smart Match:** describe a lost or found item in plain English and get ranked matches with confidence scores and reasons
- **AI draft assistant:** turn rough notes into a title, description, category, and verification question
- Claims with item descriptions, private answers, optional image proof, answer comparison hint, manual approval/rejection, notes, and failed-attempt limit
- Secure high-value drop-off instructions and admin-confirmed ID handover
- Keyword/category match suggestions, in-app notifications, optional SMTP emails
- Student dashboard, admin statistics and user/item controls, audit log, 30-day unclaimed check
- Responsive UI and persistent dark-mode preference

## How verification works

When a FOUND item is posted, its finder creates a question and expected answer. The API stores these on the Item document with Mongoose `select: false`, and public item listing/detail routes explicitly exclude the fields. The claim form fetches the question only for an authenticated claimant. On submission, the server compares the normalized answer and stores the comparison result as a reviewer hint; it never auto-approves from a match. The finder or an admin reviews the claimant's description, answer, and optional proof, then manually approves or rejects with an optional note. For a high-value item, an admin records the final handover only after checking the student's college ID.

## How the AI works

CampusFind has two AI features, both reached through the backend so the full flow is visible:

1. **Smart matching (`POST /api/ai/match` or `GET /api/items/:id/ai-matches`).** The controller reads the query and every open opposite-type listing from MongoDB. `server/src/services/aiMatcher.js` normalises text, folds common synonyms (`earbuds` → `earphone`, `flask` → `bottle`), removes stop words, and scores candidates with TF-IDF weighted cosine similarity plus category, colour, location and date signals. The API returns the top matches with a confidence percentage and human-readable reasons.
2. **Draft assistant (`POST /api/ai/draft`).** Rough notes are turned into a title, description, category and verification question. If `AI_API_KEY` is set, the server calls an OpenAI-compatible chat-completions endpoint; if the key is missing or the provider fails, the built-in local NLP fallback takes over. That keeps the demo reliable even without internet or paid credits.

The frontend demonstrates this in two places: the **AI Smart Match** panel on Browse (frontend → API → MongoDB → AI ranking → ranked cards) and the **Generate with AI** panel on the Post page (frontend → API → AI draft → prefilled form). Item detail pages also show an **AI Match Report** with score bars and reasons.

## Database schema / ER description

- **User** (`name`, unique `email`, unique `usn`, bcrypt `password`, `role`, `active`, timestamps): owns item posts, creates claims, acts on moderation and audit events.
- **Item** (`owner → User`, `type`, `title`, `category`, `description`, `location`, `date`, `images[]`, `highValue`, `status`, private verification fields, `returnedAt`, timestamps): one found or lost listing. Verification fields have `select: false` and are never part of the public item API.
- **Claim** (`item → Item`, `claimer → User`, description, private answer, proof images, `answerMatch`, status, decision note/actor/time, handover time, timestamps): evidence and state history for a claim. A user may have repeated rejected attempts, limited by configuration.
- **Notification** (`user → User`, title, message, link, `read`, timestamps): per-user in-app updates, optionally also emailed.
- **AuditLog** (`actor → User`, action, entity type/id, details, IP, timestamps): append-only record for item creation/deletion/return, claims, decisions, and handovers.

Relationships: User 1-to-many Item (owner); User 1-to-many Claim (claimer); Item 1-to-many Claim; User 1-to-many Notification; User 1-to-many AuditLog (actor). The application deletes claims when an admin deletes an item.

## API reference

All endpoints are prefixed with `/api`. Protected endpoints use `Authorization: Bearer <JWT>`. Multipart image fields use `images` for item posts and `proof` for claim evidence (up to 3 images, 5 MB each).

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/health` | GET | Public | API health check |
| `/config` | GET | Public | Return the configured college email domain for the registration form |
| `/auth/register` | POST | Public | Register using college email, name, USN, password |
| `/auth/login` | POST | Public | Return JWT and user |
| `/auth/me` | GET | Student/admin | Current user profile |
| `/items` | GET | Public | Search/filter and paginate item listings (`search`, `category`, `type`, `status`, `location`, `from`, `to`, `page`, `limit`) |
| `/items` | POST | Student/admin | Create LOST/FOUND item; multipart images |
| `/items/mine` | GET | Student/admin | Current user's item posts |
| `/items/:id` | GET | Public | Item detail (never includes private verification data) |
| `/items/:id/ai-matches` | GET | Student/admin | AI-ranked opposite-type matches with confidence and reasons |
| `/items/:id/suggestions` | GET | Public | Similar opposite-type items (AI-ranked, backward compatible) |
| `/items/:id/return` | PATCH | Owner/admin | Mark item returned |
| `/ai/status` | GET | Student/admin | Active AI engine/provider information |
| `/ai/match` | POST | Student/admin | Natural-language smart match (`{ description, type }`) |
| `/ai/draft` | POST | Student/admin | AI-assisted listing draft (`{ notes, type, category }`) |
| `/claims` | GET | Student/admin | Claims made by the user and claims on their own posts; admin sees all |
| `/claims/mine` | GET | Student/admin | Current user's claims |
| `/claims/item/:itemId/question` | GET | Student/admin | Retrieve private found-item question for a potential claimant |
| `/claims/item/:itemId` | POST | Student/admin | Submit claim and optional proof |
| `/claims/:id/decision` | PATCH | Finder/admin | Approve or reject with optional note |
| `/claims/:id/handover` | PATCH | Admin | Confirm approved claim handover after ID check |
| `/notifications` | GET | Student/admin | Current user's notifications |
| `/notifications/read-all` | PATCH | Student/admin | Mark all notifications read |
| `/notifications/:id/read` | PATCH | Student/admin | Mark one notification read |
| `/admin/stats` | GET | Admin | Item, return, pending claim, user, unclaimed counts |
| `/admin/items` | GET | Admin | List all items for the admin dashboard |
| `/admin/users` | GET | Admin | List accounts |
| `/admin/users/:id/active` | PATCH | Admin | Activate/deactivate account (`{ "active": false }`) |
| `/admin/items/:id` | DELETE | Admin | Delete item and associated claims |
| `/admin/audit` | GET | Admin | Latest 200 audit events |
| `/admin/items/auto-flag` | POST | Admin | Manually run the 30-day unclaimed check; server also runs it at startup and daily |

### Example claim request

```bash
curl -X POST http://localhost:5000/api/claims/item/ITEM_ID \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -F "description=Silver case with a small dent on its left side" \\
  -F "answer=blue sticker" \\
  -F "proof=@receipt.jpg"
```

## Screenshots

Add screenshots here after running the app, for example:

```text
![CampusFind home](docs/screenshots/home.png)
![Browse and filters](docs/screenshots/browse.png)
![Claim review dashboard](docs/screenshots/claims.png)
```

## Viva / demo talking points

1. **MVC separation:** Express routes map API URLs, controllers implement business rules, and Mongoose models define persistence and relationships.
2. **Authentication and roles:** bcrypt hashes passwords; short-lived JWT claims identify the user and role; middleware protects endpoints and admin operations.
3. **Sensitive verification:** found-item answers are excluded from public queries; answer comparison is a server-side hint and humans make the decision.
4. **State and safety:** claims follow PENDING → APPROVED/REJECTED → RETURNED; failed claims are limited; high-value handovers require admin ID confirmation.
5. **Traceability:** important state changes create audit records, while notifications connect users to claim and match updates.
6. **Extensibility:** local Multer storage can be replaced by cloud object storage; SMTP is optional; email domain and handover location are environment settings.

## Production notes

The seed credentials are for local demonstration only. Configure a strong secret and actual college email domain, keep uploads on persistent/private storage, use HTTPS, review rate limits for your deployment, and configure SMTP if email is required. For robust concurrent claim limiting, add a dedicated attempt counter or transaction-based policy rather than relying only on completed rejected claims.
