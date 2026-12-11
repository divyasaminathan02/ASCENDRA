import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Company } from '../models/index.js';
import { syncCompaniesFromWikidata } from '../services/companySync.service.js';

async function run() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(env.MONGODB_URI);

  // Backfill normalizedName / demo classification for all existing company records
  const all = await Company.find();
  let backfilled = 0;
  for (const company of all) {
    let changed = false;
    if (company.isSample && company.dataClassification !== 'demo_data') {
      company.dataClassification = 'demo_data';
      company.sourceProvider = 'Sample Seed Data';
      changed = true;
    } else if (!company.isSample && !company.sourceRecordId && company.dataClassification !== 'admin_added' && company.dataClassification !== 'officially_verified') {
      company.dataClassification = 'admin_added';
      if (!company.verificationStatus) company.verificationStatus = 'UNVERIFIED';
      changed = true;
    }
    if (!company.normalizedName) {
      changed = true;
    }
    if (changed) {
      await company.save();
      backfilled += 1;
    }
  }

  // Enrich all remaining global companies via Wikidata batches
  const syncResult = await syncCompaniesFromWikidata({
    mode: 'enrich_and_discover',
    enrichLimit: 320,
    discoverLimit: 40,
  });

  console.log(
    JSON.stringify(
      {
        backfilled,
        syncResult,
      },
      null,
      2
    )
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Company sync failed:', err);
  process.exit(1);
});
