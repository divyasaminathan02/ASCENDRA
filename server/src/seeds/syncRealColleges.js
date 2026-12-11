import { connectDB, disconnectDB } from '../config/db.js';
import { enrichEcosystem } from './seedEcosystemEnrichment.js';
import { syncRealIndianColleges } from '../services/collegeSync.service.js';
import { logger } from '../utils/logger.js';

async function main() {
  await connectDB();
  await enrichEcosystem({ disconnect: false });
  const maxPages = Number(process.env.COLLEGE_SYNC_MAX_PAGES || 5);
  const summary = await syncRealIndianColleges({ maxPages, includeHipoLabs: true });
  logger.info(summary, 'Real Indian college synchronization completed');
  console.log(JSON.stringify(summary, null, 2));
  await disconnectDB();
}

main().catch((err) => {
  logger.error({ err }, 'Real college sync failed');
  process.exit(1);
});
