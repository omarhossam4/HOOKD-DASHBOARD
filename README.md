# Brand Deals Manager

A small web app for tracking influencer / UGC brand deals. **Google Sheets is the database**: every deal is written to your sheet, and the dashboards read from it. On first run the app creates the tabs (Packages, Creators, Deals, DealCreators) and headers for you.

You do not need to be a developer to set this up. Follow the steps in order.

---

## 1. Create a blank Google Sheet

1. Go to <https://sheets.google.com> and click **Blank spreadsheet**.
2. Give it a name, e.g. `Brand Deals`.
3. Look at the address bar. The URL looks like:

   ```
   https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=0
   ```

   The long part between `/d/` and `/edit` is your **Sheet ID**. Copy it, you'll need it in step 4.

## 2. Create a Google Cloud project and a Service Account

A *service account* is a robot Google account that the app uses to read/write your sheet.

1. Go to <https://console.cloud.google.com/> and sign in.
2. Top bar → project picker → **New Project** → name it (e.g. `brand-deals`) → **Create**. Make sure it is selected.
3. **Enable the Sheets API:** menu → **APIs & Services → Library** → search **Google Sheets API** → **Enable**.
4. **Create the service account:** menu → **APIs & Services → Credentials** → **Create credentials → Service account**. Name it (e.g. `deals-app`) → **Create and continue** → skip the optional steps → **Done**.
5. Click the service account you just made → **Keys** tab → **Add key → Create new key → JSON → Create**. A `.json` file downloads. **Keep it private**: anyone with it can edit your sheet.
6. Open the JSON file in a text editor. You need two values:
   - `client_email` → this is `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `private_key` → this is `GOOGLE_PRIVATE_KEY`

## 3. Share the sheet with the service account

1. Open your Google Sheet → click **Share**.
2. Paste the service account email (the `client_email`, ending in `.iam.gserviceaccount.com`).
3. Set the role to **Editor** → untick "Notify people" → **Share**.

> If you skip this, the app shows: *"Google denied access to the spreadsheet…"*. Fix it by doing this step.

## 4. Fill in `.env.local`

1. In the project folder, copy `.env.example` to a new file named `.env.local`.
2. Fill it in:

   ```env
   GOOGLE_SERVICE_ACCOUNT_EMAIL=deals-app@brand-deals-123456.iam.gserviceaccount.com
   GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBg...lots of characters...\n-----END PRIVATE KEY-----\n"
   GOOGLE_SHEET_ID=1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=choose-a-strong-password
   SESSION_SECRET=paste-a-long-random-string-here
   ```

**How to paste the private key correctly**

The key in the JSON file already contains `\n` characters (a backslash followed by the letter n) that stand for line breaks. Copy the *whole value* of `private_key` exactly as it appears between the quotes in the JSON file, and:

- keep it on **one single line**,
- wrap it in **double quotes** `"..."`,
- **do not** replace `\n` with real line breaks. Leave the literal `\n`.

Generate a `SESSION_SECRET` by running this in a terminal and pasting the output:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 5. Run it

You need [Node.js](https://nodejs.org/) 18.18 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>, sign in with your `ADMIN_USERNAME` and `ADMIN_PASSWORD`, and you land on **New Deal**. The first time the app talks to Google it creates the tabs, bold/frozen header rows, and seeds the packages and creators.

Other commands:

```bash
npm test          # unit tests for the money math and dashboard aggregation
npm run typecheck # TypeScript check
npm run build     # production build
```

## 6. Deploy to Vercel

1. Put the project on GitHub (the `.gitignore` already keeps `.env.local` out).
2. Go to <https://vercel.com> → **Add New → Project** → import the repo. Framework: **Next.js** (auto-detected).
3. Before deploying, open **Environment Variables** and add all six: `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEET_ID`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`.
   For `GOOGLE_PRIVATE_KEY`, paste the same one-line value with the literal `\n`s. Quotes are optional on Vercel; the app strips them.
4. Click **Deploy**. Open the URL and sign in.

---

## Changing prices, packages and creators

Open the **Packages** and **Creators** tabs in your sheet and edit them directly:

- Change a price, video count or creator limits → the New Deal form picks it up within ~30 seconds.
- Add a creator: new row with the name and `TRUE` under `active`. Set `FALSE` to hide someone.
- Don't rename the column headers in row 1.

Existing deals keep the price they were saved with.

## Settings you can change in code

All in [lib/config.ts](lib/config.ts):

| Constant | Meaning |
|---|---|
| `WEEK_START_DAY` | First day of the week for the weekly dashboard (`6` = Saturday, `0` = Sunday, `1` = Monday) |
| `CURRENCY` | Label shown next to amounts (`EGP`) |
| `DEFAULT_COMMISSION_PCT` | Default commission in the form (`18`) |
| `CACHE_TTL_MS` | How long Packages/Creators/brand list are cached (30 s) |

## How it works

- `lib/sheets.ts`: the only file that talks to Google (`ensureSchema`, `getPackages`, `getCreators`, `addDeal`, `listDeals`, `updateDeal`, `deleteDeal`).
- `lib/calc.ts`: all money math, pure and unit-tested. The server **recomputes every number** before writing, so the browser can't send wrong totals.
- `lib/dashboard.ts`: weekly/monthly aggregation used by `/api/dashboard`.
- `middleware.ts`: protects every page and API route; the session is a signed, httpOnly cookie.

## Troubleshooting

| Message | Fix |
|---|---|
| "Google denied access to the spreadsheet…" | Share the sheet with the service account email as **Editor** (step 3) and make sure the Sheets API is enabled (step 2.3). |
| "Spreadsheet not found…" | `GOOGLE_SHEET_ID` is wrong: use only the part between `/d/` and `/edit`. |
| "Could not authenticate with Google…" | Re-copy `GOOGLE_PRIVATE_KEY` (one line, in quotes, with literal `\n`). |
| "Server is not configured…" on login | `ADMIN_USERNAME`, `ADMIN_PASSWORD` or `SESSION_SECRET` is missing. |
| Changed `.env.local` but nothing changed | Stop and restart `npm run dev`. |
