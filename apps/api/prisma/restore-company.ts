/**
 * Restore the company identity registry from a JSON backup.
 *
 * Used during the SQLite → PostgreSQL cutover: the five `AppSetting` rows behind
 * Company & Legal Identity are typed in by hand and would otherwise have to be
 * re-entered against the fresh database.
 *
 *   node --import tsx apps/api/prisma/restore-company.ts [path/to/backup.json]
 *
 * The backup is the exact payload of `GET /api/settings/company`, so it can also
 * be produced at any time with:
 *
 *   curl -s http://localhost:4000/api/settings/company -o .backup/company-profile.json
 *
 * Idempotent: re-running overwrites the same five rows and nothing else.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Registry section → AppSetting key. Mirrors COMPANY_KEYS in settings/company.config.ts. */
const SECTION_TO_KEY: Record<string, string> = {
  identity: "company_identity",
  contacts: "company_contacts",
  officers: "company_officers",
  brand: "company_brand",
  documents: "document_policy",
};

async function main(): Promise<void> {
  const path = resolve(
    process.argv[2] ?? resolve(__dirname, "../../../.backup/company-profile.json"),
  );

  let profile: Record<string, unknown>;
  try {
    profile = JSON.parse(readFileSync(path, "utf-8")) as Record<string, unknown>;
  } catch (err) {
    console.error(`Could not read backup at ${path}`);
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
    return;
  }

  let restored = 0;
  for (const [section, key] of Object.entries(SECTION_TO_KEY)) {
    const value = profile[section];
    if (value === undefined) {
      console.warn(`  skipped ${key} — "${section}" missing from the backup`);
      continue;
    }
    const encoded = JSON.stringify(value);
    await prisma.appSetting.upsert({
      where: { key },
      update: { value: encoded },
      create: {
        key,
        value: encoded,
        category: "company",
        description: "Restored from backup during the PostgreSQL cutover",
      },
    });
    console.log(`  restored ${key}`);
    restored++;
  }

  console.log(`\nRestored ${restored}/${Object.keys(SECTION_TO_KEY).length} sections from ${path}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
