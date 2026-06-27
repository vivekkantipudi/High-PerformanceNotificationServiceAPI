import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../../src/app';
import { Application } from 'express';

let mongod: MongoMemoryServer;

/**
 * Starts an in-memory MongoDB instance and connects Mongoose to it.
 * Call this in beforeAll() to set up the test database.
 */
export async function setupTestDatabase(): Promise<void> {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri);
}

/**
 * Clears all collections between tests to prevent data pollution.
 * Call this in afterEach() to ensure test idempotency.
 */
export async function clearTestDatabase(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
}

/**
 * Disconnects Mongoose and stops the in-memory MongoDB instance.
 * Call this in afterAll() to release resources.
 */
export async function teardownTestDatabase(): Promise<void> {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await mongod.stop();
}

/**
 * Creates a fresh Express app instance for integration testing.
 * Tests should call this after setupTestDatabase() has connected Mongoose.
 */
export function createTestApp(): Application {
  return createApp();
}
