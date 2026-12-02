# CampusFind team handoff

Use this note to clone the project, run it locally, and continue development with Codex.

## Project links

- **GitHub:** <https://github.com/Sathvika-005/Campus-Find>
- **Live website:** <https://campus-find-steel-two.vercel.app>
- **Project folder in the repository:** `build-a-complete-full-stack-web/`
- **Frontend hosting:** Vercel. The Vite app is in `client/`; pushes to `main` are connected to the existing Vercel deployment.
- **Backend:** Express REST API in `server/`. The deployed frontend gets its API base URL from the Vercel `VITE_API_URL` environment variable. That production URL and deployment secrets are intentionally not stored in GitHub; ask the project owner for the current value/access if you need to work on deployment.

The GitHub link gives access to the source code. If the repository is private, the owner must invite you as a collaborator. If you only have read access, fork it and submit a pull request. Vercel access is separate from GitHub access and is needed to change deployment settings or production environment variables.

## What CampusFind does

CampusFind is a lost-and-found app for CMRIT. Students can register with their college email and USN, post lost or found items, browse and search listings, submit claims, and track posts and claims. Admins can review claims, manage listings and accounts, see audit activity, and confirm high-value handovers after checking college ID.

The project also includes an AI layer: **AI Smart Match** ranks possible lost/found pairs using a built-in NLP engine (TF-IDF similarity, synonyms, category, colour, location and date signals), and **AI draft assist** turns rough notes into a listing draft. An optional OpenAI-compatible LLM can be enabled with `AI_API_KEY`; without a key the local NLP engine keeps the demo fully working offline. See `DEMO_GUIDE.md` for the demo script and viva talking points.

The login page has separate Student and Admin choices. A student login opens the student dashboard with the two primary actions: “Found an item? Post it” and “Lost an item? Find it.” The Browse page contains search and filters above the listings. The newest reduced-opacity illustration is `client/public/campusfind-hero-background.png`, used as the full-width Browse hero background.

## Stack and code map

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Axios, Lucide icons.
- **Backend:** Node.js, Express, MVC-style routes/controllers/models.
- **Database:** MongoDB with Mongoose.
- **Authentication:** JWT, bcrypt, student/admin role checks.
- **Uploads and email:** Multer local uploads; Nodemailer is optional when SMTP settings are supplied.
- **Security:** Helmet, CORS, rate limiting, input validation, private verification fields excluded from public item responses.

```text
client/src/components/   shared layout, route protection, item cards, toast
client/src/context/      authentication state
client/src/pages/        login/register, browse, post, item, claim, dashboard, admin
client/src/api.js        Axios API client and upload URL helper
server/src/config/       MongoDB connection
server/src/controllers/  auth, items, claims, notifications, admin behavior
server/src/models/       User, Item, Claim, Notification, AuditLog
server/src/routes/       REST endpoint definitions
server/src/middleware/   authentication, uploads, error handling
server/src/services/     AI matcher and optional LLM draft assistant
server/src/seed.js       local demonstration data
server/src/setupAdmin.js safely create/reset the configured admin without clearing listings
```

See `README.md` for the full API table, data relationships, verification design, and viva talking points.

## Demo accounts

The following student accounts are created by the seed script for the configured database. They are not guaranteed to exist in the live production database; use them after seeding a local/demo database.

| Role | Name | USN | Email | Password |
|---|---|---|---|---|
| Student | Maya Sharma | `1MV23CS001` | `maya@cmrit.ac.in` | `Campus123!` |
| Student | Arjun Rao | `1MV23CS002` | `arjun@cmrit.ac.in` | `Campus123!` |
| Student | Priya Nair | `1MV23CS003` | `priya@cmrit.ac.in` | `Campus123!` |
| Admin | Campus Security | `ADMIN001` | `admin@cmrit.ac.in` | Set privately by the project owner |

The student form asks for name, USN, email, and password; select **Student login**. For admin, select **Admin login** and use the configured admin email/password. The admin password is set through `CAMPUSFIND_ADMIN_PASSWORD`; it is not in GitHub and should be shared privately by the owner if needed. Never add it to this file, a prompt, or a commit.

## Run it locally (PowerShell)

Requirements: Node.js 20+ and a MongoDB local instance or a separate development database in MongoDB Atlas.

```powershell
git clone https://github.com/Sathvika-005/Campus-Find.git
Set-Location .\Campus-Find\build-a-complete-full-stack-web
npm install
npm run install:all
Copy-Item .env.example server/.env
Copy-Item client/.env.example client/.env
```

Edit `server/.env` and set at least:

- `MONGO_URI` to your own local/development database.
- `JWT_SECRET` to a long random value.
- `COLLEGE_EMAIL_DOMAIN=cmrit.ac.in` for CMRIT accounts.
- `CLIENT_URL=http://localhost:5173` for local CORS.

`client/.env` defaults to `VITE_API_URL=http://localhost:5000/api`. Then start both apps:

```powershell
npm run dev
```

The client is at <http://localhost:5173>; the API health route is <http://localhost:5000/api/health>.

### Seed a local demo database

The seed script **deletes existing CampusFind users, items, and claims** in the database named by `MONGO_URI` before recreating sample data. Use it only with a disposable/local database, never the shared production database.

```powershell
$env:CAMPUSFIND_ADMIN_PASSWORD = 'choose-a-private-password-of-8-or-more-characters'
npm run seed
```

This creates the two student accounts above, sample listings, and `admin@cmrit.ac.in` (or the configured domain). To create/reset the admin without clearing listings, set the same environment variable and run:

```powershell
npm run setup-admin --prefix server
```

That command changes the admin password in the database configured by `server/.env`; use a local database unless intentionally rotating a shared admin credential.

## Data, secrets, and working together

- Do not commit `.env`, `server/.env`, `client/.env`, MongoDB connection strings, JWT secrets, SMTP passwords, admin passwords, or production environment values.
- Each teammate should use a separate local/development MongoDB database. The production app uses deployment environment variables and data; never run the seed command against it.
- Work on a feature branch, e.g. `git switch -c codex/short-feature-name`, then push the branch and open a pull request. Avoid direct pushes to `main` while collaborating.
- Ask the owner before changing authentication, role access, listing/claim behavior, production data, deployment settings, or existing page/navigation flows.
- Local Multer uploads are saved to `server/uploads`; local-disk uploads are not a substitute for persistent cloud storage in production. Email requires SMTP configuration.

## Copy/paste prompt for Codex

```text
You are helping me continue the existing CampusFind Full Stack Development course project. Repository: https://github.com/Sathvika-005/Campus-Find. The application is inside build-a-complete-full-stack-web/. Read README.md and TEAM_HANDOFF.md before making changes.

CampusFind is a React 18/Vite/Tailwind/React Router/Axios frontend and Node/Express/Mongoose REST API for a single CMRIT college. It has JWT/bcrypt student and admin authentication, item posts and search, claim verification, notifications, audit logs, and admin handover review. The live frontend is https://campus-find-steel-two.vercel.app; it uses VITE_API_URL for its backend. Do not assume production secrets or database access are available from GitHub.

Important existing UX: the login page has Student login and Admin login; successful student login goes to the student dashboard with clear “Found an item? Post it” and “Lost an item? Find it” actions. Browse has search/filters above listings and the latest user-provided reduced-opacity image as a full-width hero background. Preserve navigation, data flows, role checks, claim verification, and all working pages unless I explicitly ask for a change.

Before editing, inspect the current code and Git status. Make only the changes needed for my request, on a feature branch; do not overwrite unrelated work. Keep secrets out of Git and never commit .env files. Never run `npm run seed` against production: server/src/seed.js deletes existing users, items, and claims in the configured database. Use a separate local MongoDB database for development. Admin credentials are configured privately through CAMPUSFIND_ADMIN_PASSWORD and must not be guessed or committed.

To run locally, follow TEAM_HANDOFF.md. After frontend changes, run `npm run build --prefix client` and report the result. Before finishing, summarize changed files, behavior, validation performed, and any deployment steps still needed. Do not change production data or deployment settings without explicit instructions.
```
