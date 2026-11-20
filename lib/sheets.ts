import "server-only";
import { randomBytes } from "crypto";
import { auth as googleAuth, sheets as createSheets, type sheets_v4 } from "@googleapis/sheets";
import { buildDeal, makeDealId } from "./calc";
import { CACHE_TTL_MS } from "./config";
import { NotFoundError, SheetsError, ValidationError } from "./errors";
import type { Creator, Deal, DealCreator, DealInput, Package } from "./types";

/* ------------------------------------------------------------------ */
/* Schema                                                              */
/* ------------------------------------------------------------------ */

const HEADERS = {
  Packages: ["package", "videos", "min_creators", "max_creators", "price"],
  Creators: ["name", "active"],
  Deals: [
    "deal_id", "created_at", "deal_date", "brand_name", "package", "videos", "package_price",
    "items_received", "creators_count", "creators_cost", "delivery_cost", "profit",
    "commission_pct", "commission_amount", "net_profit", "flex_share", "daly_share", "notes",
  ],
  DealCreators: ["deal_id", "deal_date", "brand_name", "creator_name", "creator_price", "delivery_cost"],
} as const;

type TabName = keyof typeof HEADERS;
const TAB_NAMES = Object.keys(HEADERS) as TabName[];

const SEED_PACKAGES: (string | number)[][] = [
  ["Starter", 3, 1, 1, 3300],
  ["Growth", 6, 2, 2, 6600],
  ["Scale", 9, 3, 3, 8400],
  ["Performance", 12, 3, 4, 11400],
];
const SEED_CREATORS: (string | boolean)[][] = [
  ["Bastawesy", true],
  ["Karam", true],
  ["Ziad", true],
  ["Yassin", true],
];

/** "A".."Z" letter for the last column of a tab. */
const lastCol = (tab: TabName) => String.fromCharCode(64 + HEADERS[tab].length);

/* ------------------------------------------------------------------ */
/* Client + error mapping                                              */
/* ------------------------------------------------------------------ */

let _api: sheets_v4.Sheets | null = null;

function spreadsheetId(): string {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new SheetsError("GOOGLE_SHEET_ID is not set. Add it to .env.local (see README step 4).");
  return id;
}

function api(): sheets_v4.Sheets {
  if (_api) return _api;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let key = process.env.GOOGLE_PRIVATE_KEY;
  if (!email || !key) {
    throw new SheetsError(
      "GOOGLE_SERVICE_ACCOUNT_EMAIL or GOOGLE_PRIVATE_KEY is not set. Add them to .env.local (see README step 4).",
    );
  }
  key = key.trim().replace(/^"|"$/g, "").replace(/\\n/g, "\n");
  const auth = new googleAuth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  _api = createSheets({ version: "v4", auth });
  return _api;
}

/** Wrap a Google call so failures become readable SheetsErrors. */
async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e: unknown) {
    if (e instanceof SheetsError || e instanceof ValidationError || e instanceof NotFoundError) throw e;
    const err = e as { code?: number | string; status?: number; message?: string };
    const code = Number(err.code ?? err.status);
    const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? "your service account email";
    if (code === 403) {
      throw new SheetsError(
        `Google denied access to the spreadsheet. Open the sheet, click Share, add ${email} as an Editor, and make sure the Google Sheets API is enabled in your Google Cloud project.`,
        403,
      );
    }
    if (code === 404) {
      throw new SheetsError(
        "Spreadsheet not found. Check that GOOGLE_SHEET_ID is the long ID from the sheet URL (between /d/ and /edit).",
        404,
      );
    }
    if (code === 429) {
      throw new SheetsError("Google Sheets rate limit reached. Wait a few seconds and try again.", 429);
    }
    if (/DECODER|PEM|private key|invalid_grant|unauthorized_client|invalid_client/i.test(err.message ?? "")) {
      throw new SheetsError(
        "Could not authenticate with Google. Re-check GOOGLE_PRIVATE_KEY (it must keep its \\n line breaks) and GOOGLE_SERVICE_ACCOUNT_EMAIL.",
        500,
      );
    }
    throw new SheetsError(`Google Sheets error: ${err.message ?? "unknown error"}`, 500);
  }
}

/* ------------------------------------------------------------------ */
/* Tiny TTL cache                                                      */
/* ------------------------------------------------------------------ */

const cache = new Map<string, { at: number; value: unknown }>();

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Call after any write so lists/brands refresh immediately. */
function invalidate() {
  cache.delete("brands");
}

/* ------------------------------------------------------------------ */
/* ensureSchema                                                        */
/* ------------------------------------------------------------------ */

const sheetIds: Partial<Record<TabName, number>> = {};
let schemaPromise: Promise<void> | null = null;

/** Creates missing tabs, bold + frozen headers and seed data. Safe to call repeatedly. */
export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = doEnsureSchema().catch((e) => {
      schemaPromise = null; // retry next time (e.g. after the user shares the sheet)
      throw e;
    });
  }
  return schemaPromise;
}

async function doEnsureSchema(): Promise<void> {
  const id = spreadsheetId();
  const sheets = api();

  const meta = await call(() => sheets.spreadsheets.get({ spreadsheetId: id, fields: "sheets.properties" }));
  const existing = meta.data.sheets ?? [];
  const byTitle = new Map(existing.map((s) => [s.properties?.title ?? "", s.properties?.sheetId ?? 0]));

  const requests: sheets_v4.Schema$Request[] = [];
  const toAdd = TAB_NAMES.filter((t) => !byTitle.has(t));

  // A brand-new spreadsheet has one empty "Sheet1": reuse it as Packages instead of leaving clutter.
  let renamed: TabName | null = null;
  if (existing.length === 1 && toAdd.includes("Packages")) {
    const only = existing[0].properties;
    if (only && /^sheet ?1$/i.test(only.title ?? "")) {
      requests.push({
        updateSheetProperties: {
          properties: { sheetId: only.sheetId, title: "Packages" },
          fields: "title",
        },
      });
      byTitle.set("Packages", only.sheetId ?? 0);
      byTitle.delete(only.title ?? "");
      renamed = "Packages";
    }
  }
  for (const t of toAdd) {
    if (t === renamed) continue;
    requests.push({ addSheet: { properties: { title: t } } });
  }

  if (requests.length) {
    const res = await call(() =>
      sheets.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests } }),
    );
    for (const r of res.data.replies ?? []) {
      const p = r.addSheet?.properties;
      if (p?.title) byTitle.set(p.title, p.sheetId ?? 0);
    }
  }
  for (const t of TAB_NAMES) sheetIds[t] = byTitle.get(t);

  // Any tab whose header row is empty gets headers + formatting (+ seed data).
  const headerCheck = await call(() =>
    sheets.spreadsheets.values.batchGet({
      spreadsheetId: id,
      ranges: TAB_NAMES.map((t) => `${t}!A1:${lastCol(t)}1`),
    }),
  );
  const needsSetup = TAB_NAMES.filter((_, i) => !(headerCheck.data.valueRanges?.[i]?.values?.[0]?.length));
  if (needsSetup.length === 0) return;

  const fmt: sheets_v4.Schema$Request[] = needsSetup.flatMap((t) => [
    {
      repeatCell: {
        range: { sheetId: sheetIds[t], startRowIndex: 0, endRowIndex: 1 },
        cell: { userEnteredFormat: { textFormat: { bold: true } } },
        fields: "userEnteredFormat.textFormat.bold",
      },
    },
    {
      updateSheetProperties: {
        properties: { sheetId: sheetIds[t], gridProperties: { frozenRowCount: 1 } },
        fields: "gridProperties.frozenRowCount",
      },
    },
  ]);
  await call(() =>
    sheets.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: fmt } }),
  );

  const data: sheets_v4.Schema$ValueRange[] = needsSetup.map((t) => {
    let values: (string | number | boolean)[][] = [[...HEADERS[t]]];
    if (t === "Packages") values = [...values, ...SEED_PACKAGES];
    if (t === "Creators") values = [...values, ...SEED_CREATORS];
    return { range: `${t}!A1`, values };
  });
  await call(() =>
    sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: id,
      requestBody: { valueInputOption: "RAW", data },
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Cell parsing helpers                                                */
/* ------------------------------------------------------------------ */

type Cell = string | number | boolean | null | undefined;

const str = (v: Cell) => (v == null ? "" : String(v));
const num = (v: Cell) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const bool = (v: Cell) => (typeof v === "boolean" ? v : /^(true|yes|1)$/i.test(str(v).trim()));

/** Accepts "2026-11-18" text or a Sheets serial date number (if someone retyped it in the sheet). */
function dateStr(v: Cell): string {
  if (typeof v === "number") {
    return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86_400_000).toISOString().slice(0, 10);
  }
  const s = str(v).trim();
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s;
}

async function readRange(range: string): Promise<Cell[][]> {
  const res = await call(() =>
    api().spreadsheets.values.get({
      spreadsheetId: spreadsheetId(),
      range,
      valueRenderOption: "UNFORMATTED_VALUE",
    }),
  );
  return (res.data.values ?? []) as Cell[][];
}

/* ------------------------------------------------------------------ */
/* Packages & Creators                                                 */
/* ------------------------------------------------------------------ */

export async function getPackages(): Promise<Package[]> {
  await ensureSchema();
  return cached("packages", async () => {
    const rows = await readRange("Packages!A2:E");
    return rows
      .filter((r) => str(r[0]).trim())
      .map((r) => ({
        package: str(r[0]).trim(),
        videos: num(r[1]),
        minCreators: num(r[2]),
        maxCreators: num(r[3]) || num(r[2]),
        price: num(r[4]),
      }));
  });
}

export async function getCreators(): Promise<Creator[]> {
  await ensureSchema();
  return cached("creators", async () => {
    const rows = await readRange("Creators!A2:B");
    return rows
      .filter((r) => str(r[0]).trim())
      .map((r) => ({ name: str(r[0]).trim(), active: bool(r[1]) }));
  });
}

/* ------------------------------------------------------------------ */
/* Deals                                                               */
/* ------------------------------------------------------------------ */

function dealToRow(d: Deal): (string | number)[] {
  return [
    d.dealId, d.createdAt, d.dealDate, d.brandName, d.package, d.videos, d.packagePrice,
    d.itemsReceived, d.creatorsCount, d.creatorsCost, d.deliveryCost, d.profit,
    d.commissionPct, d.commissionAmount, d.netProfit, d.flexShare, d.dalyShare, d.notes,
  ];
}

function creatorToRow(c: DealCreator): (string | number)[] {
  return [c.dealId, c.dealDate, c.brandName, c.creatorName, c.creatorPrice, c.deliveryCost];
}

function rowToDeal(r: Cell[]): Deal {
  return {
    dealId: str(r[0]),
    createdAt: str(r[1]),
    dealDate: dateStr(r[2]),
    brandName: str(r[3]),
    package: str(r[4]),
    videos: num(r[5]),
    packagePrice: num(r[6]),
    itemsReceived: num(r[7]),
    creatorsCount: num(r[8]),
    creatorsCost: num(r[9]),
    deliveryCost: num(r[10]),
    profit: num(r[11]),
    commissionPct: num(r[12]),
    commissionAmount: num(r[13]),
    netProfit: num(r[14]),
    flexShare: num(r[15]),
    dalyShare: num(r[16]),
    notes: str(r[17]),
    creators: [],
  };
}

function rowToCreator(r: Cell[]): DealCreator {
  return {
    dealId: str(r[0]),
    dealDate: dateStr(r[1]),
    brandName: str(r[2]),
    creatorName: str(r[3]),
    creatorPrice: num(r[4]),
    deliveryCost: num(r[5]),
  };
}

/** All deals (newest first) with their creators attached. One API call for both tabs. */
export async function listDeals(): Promise<Deal[]> {
  await ensureSchema();
  const res = await call(() =>
    api().spreadsheets.values.batchGet({
      spreadsheetId: spreadsheetId(),
      ranges: [`Deals!A2:${lastCol("Deals")}`, `DealCreators!A2:${lastCol("DealCreators")}`],
      valueRenderOption: "UNFORMATTED_VALUE",
    }),
  );
  const dealRows = (res.data.valueRanges?.[0]?.values ?? []) as Cell[][];
  const creatorRows = (res.data.valueRanges?.[1]?.values ?? []) as Cell[][];

  const byDeal = new Map<string, DealCreator[]>();
  for (const r of creatorRows) {
    if (!str(r[0])) continue;
    const c = rowToCreator(r);
    const list = byDeal.get(c.dealId) ?? [];
    list.push(c);
    byDeal.set(c.dealId, list);
  }

  return dealRows
    .filter((r) => str(r[0]))
    .map((r) => {
      const d = rowToDeal(r);
      d.creators = byDeal.get(d.dealId) ?? [];
      return d;
    })
    .sort((a, b) => b.dealDate.localeCompare(a.dealDate) || b.createdAt.localeCompare(a.createdAt));
}

/** Distinct brand names for autocomplete. */
export async function listBrands(): Promise<string[]> {
  await ensureSchema();
  return cached("brands", async () => {
    const rows = await readRange("Deals!D2:D");
    const seen = new Map<string, string>();
    for (const r of rows) {
      const name = str(r[0]).trim();
      if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  });
}

function newDealId(dealDate: string) {
  return makeDealId(dealDate, () =>
    Array.from(randomBytes(4))
      .map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32])
      .join(""),
  );
}

async function appendRows(tab: TabName, rows: (string | number)[][]) {
  if (!rows.length) return;
  await call(() =>
    api().spreadsheets.values.append({
      spreadsheetId: spreadsheetId(),
      range: `${tab}!A1`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: rows },
    }),
  );
}

/** 1-based sheet row numbers (header = row 1) whose column A equals dealId. */
async function findRows(tab: "Deals" | "DealCreators", dealId: string): Promise<number[]> {
  const col = await readRange(`${tab}!A:A`);
  const rows: number[] = [];
  col.forEach((r, i) => {
    if (i > 0 && str(r[0]) === dealId) rows.push(i + 1);
  });
  return rows;
}

async function deleteRows(tab: TabName, rows: number[]) {
  if (!rows.length) return;
  const sheetId = sheetIds[tab];
  // Delete bottom-up so earlier indexes stay valid.
  const requests: sheets_v4.Schema$Request[] = [...rows]
    .sort((a, b) => b - a)
    .map((row) => ({
      deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: row - 1, endIndex: row } },
    }));
  await call(() =>
    api().spreadsheets.batchUpdate({ spreadsheetId: spreadsheetId(), requestBody: { requests } }),
  );
}

export async function addDeal(input: DealInput): Promise<Deal> {
  const packages = await getPackages();
  const pkg = packages.find((p) => p.package === input.package);
  const dealDate = String(input.dealDate ?? "");
  const deal = buildDeal(input, pkg, { dealId: newDealId(dealDate), createdAt: new Date().toISOString() });

  await appendRows("Deals", [dealToRow(deal)]);
  try {
    await appendRows("DealCreators", deal.creators.map(creatorToRow));
  } catch (e) {
    await deleteDeal(deal.dealId).catch(() => {}); // don't leave a deal without creators
    throw e;
  }
  invalidate();
  return deal;
}

export async function updateDeal(dealId: string, input: DealInput): Promise<Deal> {
  await ensureSchema();
  const [dealRow] = await findRows("Deals", dealId);
  if (!dealRow) throw new NotFoundError(`Deal ${dealId} was not found (it may have been deleted).`);

  const existing = await readRange(`Deals!B${dealRow}:B${dealRow}`);
  const createdAt = str(existing[0]?.[0]) || new Date().toISOString();

  const packages = await getPackages();
  const pkg = packages.find((p) => p.package === input.package);
  const deal = buildDeal(input, pkg, { dealId, createdAt });

  await call(() =>
    api().spreadsheets.values.update({
      spreadsheetId: spreadsheetId(),
      range: `Deals!A${dealRow}:${lastCol("Deals")}${dealRow}`,
      valueInputOption: "RAW",
      requestBody: { values: [dealToRow(deal)] },
    }),
  );
  await deleteRows("DealCreators", await findRows("DealCreators", dealId));
  await appendRows("DealCreators", deal.creators.map(creatorToRow));
  invalidate();
  return deal;
}

/** Removes the deal and its creator rows. Returns false if the deal does not exist. */
export async function deleteDeal(dealId: string): Promise<boolean> {
  await ensureSchema();
  const dealRows = await findRows("Deals", dealId);
  const creatorRows = await findRows("DealCreators", dealId);
  if (!dealRows.length && !creatorRows.length) return false;
  await deleteRows("DealCreators", creatorRows);
  await deleteRows("Deals", dealRows);
  invalidate();
  return true;
}
