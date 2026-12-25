import { closeSync, lstatSync, mkdirSync, openSync } from "node:fs";
import { dirname, isAbsolute, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

// Limits count attempted provider requests, not money, tokens or credits.
export const defaults = {
  explain: { daily: 20, total: 60 },
  speech: { daily: 10, total: 30 },
  transcribe: { daily: 8, total: 24 },
} as const;
export type Product = keyof typeof defaults;
type Limits = Record<Product, { daily: number; total: number }>;
type Decision = "ok" | "limit" | "unavailable";
export type Take = (product: Product) => Decision;
const products = Object.keys(defaults) as Product[];

// Optional server configuration can lower, but not raise, these hard ceilings.
export function parseLimits(
  env: Record<string, string | undefined>,
): Limits | null {
  const out = {} as Limits;
  for (const p of products) {
    out[p] = { ...defaults[p] };
    for (const period of ["daily", "total"] as const) {
      const raw =
        env["SAMJHADO_" + p.toUpperCase() + "_" + period.toUpperCase()];
      if (raw === undefined) continue;
      if (!/^\d+$/.test(raw)) return null;
      const n = Number(raw);
      if (!Number.isSafeInteger(n) || n > defaults[p][period]) return null;
      out[p][period] = n;
    }
  }
  return out;
}
// Explicit test double only. Real routes default to persistent take.
export function memoryBudget(): Take {
  const remaining = Object.fromEntries(
    products.map((p) => [p, defaults[p].daily]),
  ) as Record<Product, number>;
  return (product) =>
    remaining[product] > 0 ? (remaining[product]--, "ok") : "limit";
}
type Row = { product: Product; day: string; daily: number; total: number };
function validDate(day: unknown): day is string {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  try {
    return new Date(day + "T00:00:00Z").toISOString().slice(0, 10) === day;
  } catch {
    return false;
  }
}

export function persistentBudget(
  file: string,
  limits: Limits,
  now: () => Date = () => new Date(),
): Take {
  return (product) => {
    let db: DatabaseSync | undefined,
      transaction = false;
    try {
      const today = now().toISOString().slice(0, 10);
      if (!validDate(today) || !products.includes(product))
        return "unavailable";
      for (const p of products)
        for (const span of ["daily", "total"] as const) {
          const n = limits[p]?.[span];
          if (!Number.isSafeInteger(n) || n < 0 || n > defaults[p][span])
            return "unavailable";
        }
      mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
      let created = false;
      try {
        const fd = openSync(file, "wx", 0o600);
        closeSync(fd);
        created = true;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
      if (!lstatSync(file).isFile()) return "unavailable";
      db = new DatabaseSync(file);
      db.exec(
        "PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF;",
      );
      db.exec("BEGIN IMMEDIATE");
      transaction = true;
      // Initialize only a new file, never recreate a missing table in an existing database.
      if (created) {
        db.exec(`CREATE TABLE attempts (
          product TEXT PRIMARY KEY CHECK(product IN ('explain','speech','transcribe')),
          day TEXT NOT NULL CHECK(length(day)=10),
          daily INTEGER NOT NULL CHECK(daily>=0),
          total INTEGER NOT NULL CHECK(total>=daily)
        ) STRICT`);
        const insert = db.prepare("INSERT INTO attempts VALUES (?, ?, 0, 0)");
        for (const p of products) insert.run(p, today);
      }
      const rows = db
        .prepare("SELECT product, day, daily, total FROM attempts")
        .all() as unknown as Row[];
      if (
        rows.length !== products.length ||
        new Set(rows.map((r) => r.product)).size !== products.length ||
        rows.some(
          (r) =>
            !products.includes(r.product) ||
            !validDate(r.day) ||
            r.day > today ||
            !Number.isSafeInteger(r.daily) ||
            !Number.isSafeInteger(r.total) ||
            r.daily < 0 ||
            r.total < r.daily,
        )
      )
        throw Error("Invalid ledger state");
      const current = rows.find((r) => r.product === product)!;
      const daily = current.day === today ? current.daily : 0;
      const cap = limits[product];
      if (daily >= cap.daily || current.total >= cap.total) {
        db.exec("COMMIT");
        transaction = false;
        return "limit";
      }
      // Reservation is committed before any external call, including calls that later fail.
      const update = db
        .prepare("UPDATE attempts SET day=?, daily=?, total=? WHERE product=?")
        .run(today, daily + 1, current.total + 1, product);
      if (update.changes !== 1) throw Error("Invalid ledger write");
      db.exec("COMMIT");
      transaction = false;
      return "ok";
    } catch {
      // Never call the provider with a corrupt, locked, read-only or invalid ledger.
      if (transaction) {
        try {
          db?.exec("ROLLBACK");
        } catch {}
      }
      return "unavailable";
    } finally {
      try {
        db?.close();
      } catch {}
    }
  };
}

const defaultFile = fileURLToPath(
  new URL("../../../.samjhado-budget/attempts.sqlite", import.meta.url),
);
const publicDir = fileURLToPath(new URL("../../web/", import.meta.url));
export const takeAttempt: Take = (product) => {
  // Read lazily: .env is loaded by server.ts after static module imports.
  const limits = parseLimits(process.env);
  if (!limits) return "unavailable";
  const file = process.env.SAMJHADO_BUDGET_FILE ?? defaultFile;
  if (!isAbsolute(file) || resolve(file).startsWith(resolve(publicDir) + sep))
    return "unavailable";
  return persistentBudget(file, limits)(product);
};

export function budgetProblem(decision: Exclude<Decision, "ok">) {
  return decision === "limit"
    ? {
        status: 429,
        error:
          "The local daily or total Sarvam attempt limit has been reached. Restarting will not reset it. You can still use the original text and device tools.",
      }
    : {
        status: 503,
        error:
          "The local attempt ledger is unavailable. No Sarvam request was sent. Check the server’s ledger configuration and storage.",
      };
}
