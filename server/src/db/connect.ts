import mongoose from 'mongoose';
import { env } from '../config/env.js';

/**
 * Connect to MongoDB using MONGODB_URI from environment config.
 */
export async function connectDb(uri: string = env.MONGODB_URI): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  return mongoose.connect(uri);
}

/**
 * Gracefully close the active MongoDB connection.
 */
export async function disconnectDb(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
