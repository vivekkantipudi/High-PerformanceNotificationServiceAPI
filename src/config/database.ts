import mongoose from 'mongoose';

/**
 * Establishes a connection to MongoDB using the URI from environment variables.
 * Logs connection events for observability.
 *
 * @param uri - Optional override URI (used in tests to connect to in-memory server)
 */
export async function connectDatabase(uri?: string): Promise<void> {
  const mongoUri = uri ?? process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error(
      'MONGODB_URI is not defined. Set it in your .env file or environment.'
    );
  }

  // Mongoose 7+ connection options — no deprecated options needed
  await mongoose.connect(mongoUri);

  mongoose.connection.on('connected', () => {
    console.log(`[Database] Connected to MongoDB: ${mongoUri}`);
  });

  mongoose.connection.on('error', (err: Error) => {
    console.error('[Database] MongoDB connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.log('[Database] MongoDB disconnected');
  });
}

/**
 * Gracefully closes the MongoDB connection.
 * Used during application shutdown and in test teardown.
 */
export async function disconnectDatabase(): Promise<void> {
  await mongoose.connection.close();
  console.log('[Database] Connection closed');
}
