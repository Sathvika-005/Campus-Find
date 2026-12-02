# CampusFind — demo guide

Everything needed for tomorrow's demo, including the AI flow, in one place.

## 1. Run it locally (5 minutes)

```powershell
npm install
npm run install:all
```

Create `server/.env` from `.env.example` and set at least:

```env
MONGO_URI=mongodb://127.0.0.1:27017/campusfind
JWT_SECRET=put-a-long-random-value-here
CLIENT_URL=http://localhost:5173
COLLEGE_EMAIL_DOMAIN=cmrit.ac.in
```

The AI works with **no key** using the built-in NLP engine. If you want the optional LLM draft assistant, also set:

```env
AI_API_KEY=your-openai-compatible-key
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

Seed the demo data (this clears the configured database — use a local/dev database only):

```powershell
$env:CAMPUSFIND_ADMIN_PASSWORD='CampusDemo123!'
npm run seed
npm run dev
```

Open http://localhost:5173.

## 2. Demo accounts

| Role | Name | USN | Email | Password |
|---|---|---|---|---|
| Student | Maya Sharma | `1MV23CS001` | `maya@cmrit.ac.in` | `Campus123!` |
| Student | Arjun Rao | `1MV23CS002` | `arjun@cmrit.ac.in` | `Campus123!` |
| Student | Priya Nair | `1MV23CS003` | `priya@cmrit.ac.in` | `Campus123!` |
| Admin | Campus Security | `ADMIN001` | `admin@cmrit.ac.in` | the value of `CAMPUSFIND_ADMIN_PASSWORD` |

The login form asks for the student's **name and USN** as an extra check, so fill all four fields.

## 3. 3-minute demo script

### A. AI Smart Match (frontend → backend → MongoDB → AI)

1. Log in as **Maya**.
2. On **Lost & found**, click **Try AI Smart Match**.
3. Choose **I lost something** and type:

   > I lost my blue steel water bottle with a black lid near the library

4. Click **Find AI matches**.
5. Point out the ranked card: **80–95% confidence**, a score bar, and reasons such as “Shared keywords: blue, steel, water, bottle”, “Same category”, “Similar location”.
6. Open the match to show the **AI Match Report** on the item page.

What to say: “The backend reads the matching listings from MongoDB, the NLP engine normalises synonyms, computes TF-IDF cosine similarity plus category/location/date signals, and returns a scored, explainable result.”

### B. AI draft assistant

1. Click **Post item** → **I found something** (or use the existing form).
2. In the **CampusFind AI** box, type:

   > found a black Dell laptop charger in computer lab 3 this afternoon, small white sticker on the plug

3. Click **Generate with AI**. The title, description, category and private verification question are filled in.
4. Type a private verification answer (for example, “white sticker on the plug”), then edit anything else, add photos if you like, and submit.
5. Point out the success notice: the new post is automatically compared against open listings and shows the top AI match.

What to say: “The same backend uses an optional LLM when `AI_API_KEY` is configured, with a deterministic built-in NLP fallback so the demo never depends on external credits or internet.”

### C. Claims, admin and audit trail

1. As **Maya**, open **My dashboard** → **Claims to review**. The seeded pending claim from Arjun is visible with the private answer and the “Answer matches” hint.
2. Approve it. The claim moves to approved and the competing claims are automatically closed.
3. Log out, choose **Admin login**, sign in with the admin account.
4. In the admin dashboard show:
   - pending claims and the review queue,
   - the “Claimed items” tab,
   - **Confirm ID & handover** for a high-value item,
   - the **Audit log** tab showing item/claim/handover events.
5. Open **Notifications** as a student to show the unread badge and AI match notification.

### D. Optional high-value flow

1. Post a FOUND item with **This is a high-value item** checked.
2. Show the drop-off instructions.
3. As admin, approve the claim and confirm the ID handover.

## 4. What to tell the examiner

**Where is the AI?**
- `server/src/services/aiMatcher.js` — NLP matching engine (token normalisation, synonym folding, TF-IDF cosine similarity, category/colour/location/date scoring, confidence + reasons).
- `server/src/services/ai.js` — optional OpenAI-compatible LLM draft assistant with a local fallback.
- `server/src/controllers/aiController.js` — endpoints that connect MongoDB data to the AI layer.
- Frontend: Browse AI panel, Post AI panel, Item detail AI Match Report.

**Complete flow:** React UI → Express route (`/api/ai/match`, `/api/ai/draft`, `/api/items/:id/ai-matches`) → controller → MongoDB listings → AI service → JSON response → rendered cards/form fields.

**Why a fallback?** Reliability. The project still demonstrates AI without exposing API keys or depending on a paid provider during the viva.

**Other talking points:**
- JWT + bcrypt + role checks, Helmet, rate limiting.
- Private verification question/answer with `select: false`; it never appears on public item APIs.
- Claims are reviewed by a human; AI only ranks and explains, it never approves.
- Race-safe claim locking with an atomic `findOneAndUpdate`.
- Audit log for item creation, claim decisions and handovers.
- MongoDB relationships: User → Items, User → Claims, Item → Claims, User → Notifications/AuditLogs.

## 5. If something breaks

| Problem | Fix |
|---|---|
| API cannot connect to MongoDB | Check `server/.env` `MONGO_URI`; Atlas users must whitelist their IP. |
| CORS error | `CLIENT_URL` must match the browser URL exactly (`http://localhost:5173`). |
| Login says name/USN does not match | Use the exact seeded name and USN shown above. |
| AI draft uses “Built-in AI” | No `AI_API_KEY` is set — this is expected and still works. `AI_API_KEY` is optional. |
| AI provider error in console | The server automatically falls back to local NLP; the demo continues. |
| Images not loading | Local uploads live in `server/uploads`; make sure the API is running. |
| Seed deleted data | `npm run seed` clears users/items/claims — only run it against a local/demo database. |

## 6. Files changed for this demo

**Backend**
- `server/src/services/aiMatcher.js` (new) — NLP matching
- `server/src/services/ai.js` (new) — LLM draft + fallback
- `server/src/controllers/aiController.js` (new)
- `server/src/routes/aiRoutes.js` (new)
- `server/src/routes/itemRoutes.js` — AI match route
- `server/src/controllers/itemController.js` — AI matches on create, privacy cleanup
- `server/src/controllers/claimController.js` — race-safe claim lock, competing-claim cleanup
- `server/src/utils/notify.js` — notifications/email can no longer break requests
- `server/src/app.js` — AI routes, trust proxy, safer CORS
- `server/src/server.js` — env check + graceful shutdown
- `server/src/seed.js` — demo listings with obvious AI matches and a pending claim
- `server/package.json` — Multer 2.x

**Frontend**
- `client/src/pages/Browse.jsx` — AI Smart Match panel
- `client/src/pages/Post.jsx` — AI draft assistant
- `client/src/pages/ItemDetail.jsx` — AI Match Report with score/reasons
- `client/src/pages/Notifications.jsx` — live badge event, read handling
- `client/src/components/Layout.jsx` — notification polling, accessible controls, theme handling
- `client/src/components/ItemCard.jsx` — lazy images + alt text
- `client/src/components/Toast.jsx` — accessible live region
- `client/src/api.js` — 401 handling + timeout
- `client/src/styles.css`, `client/src/start.css` — AI UI, hero fixes, readability
- `client/index.html` — theme bootstrap, meta tags
- `README.md` — AI docs and API table
