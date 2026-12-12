import fs from 'fs';
import path from 'path';
import type { AppDatabase } from '../src/types/finance.ts';
import {
  buildRealInitialDatabase,
  migrateInitialCustomerNames,
} from '../src/data/initialRealData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'aureon-database.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDatabase(): AppDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = buildRealInitialDatabase();
    writeDatabase(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    const fallback = buildRealInitialDatabase();
    const assembled: AppDatabase = {
      products: Array.isArray(parsed.products) ? parsed.products : fallback.products,
      sales: Array.isArray(parsed.sales) ? parsed.sales : fallback.sales,
      payments: Array.isArray(parsed.payments) ? parsed.payments : fallback.payments,
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : fallback.purchases,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : fallback.expenses,
      movements: Array.isArray(parsed.movements) ? parsed.movements : fallback.movements,
      settings: {
        ...fallback.settings,
        ...(parsed.settings || {}),
      },
    };
    const { db: migrated, changed } = migrateInitialCustomerNames(assembled);
    if (changed) {
      writeDatabase(migrated);
    }
    return migrated;
  } catch (err) {
    console.error('Erro ao ler banco de dados no servidor:', err);
    const initial = buildRealInitialDatabase();
    writeDatabase(initial);
    return initial;
  }
}

export function writeDatabase(nextDb: AppDatabase): AppDatabase {
  ensureDataDir();
  const tempPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(nextDb, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_FILE);
  return nextDb;
}

export function resetToInitialRealDatabase(): AppDatabase {
  const initial = buildRealInitialDatabase();
  return writeDatabase(initial);
}
