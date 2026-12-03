import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8000,
  });
  logger.info({ db: mongoose.connection.name }, 'Connected to MongoDB');
}

export async function disconnectDB() {
  await mongoose.disconnect();
  logger.info('Disconnected from MongoDB');
}
