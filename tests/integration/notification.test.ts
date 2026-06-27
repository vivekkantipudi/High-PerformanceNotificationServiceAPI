import request from 'supertest';
import { Application } from 'express';
import mongoose from 'mongoose';
import { NotificationModel } from '../../src/models/Notification';
import { NotificationType } from '../../src/models/types';
import {
  setupTestDatabase,
  clearTestDatabase,
  teardownTestDatabase,
  createTestApp,
} from '../helpers/testServer';

/**
 * Integration Tests: Notification API Endpoints
 *
 * Strategy:
 * - mongodb-memory-server provides a real in-memory MongoDB instance
 * - supertest makes actual HTTP requests to the Express app
 * - Tests verify the full request lifecycle: HTTP → Validation → Service → DB → Response
 * - Each test file gets its own DB connection; afterEach clears collections
 */
describe('Notification API Integration Tests', () => {
  let app: Application;

  beforeAll(async () => {
    await setupTestDatabase();
    app = createTestApp();
  });

  afterEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  // ─── POST /api/notifications ──────────────────────────────────────────────

  describe('POST /api/notifications', () => {
    describe('Happy Paths', () => {
      it('should create an EMAIL notification and return 201 with the persisted entity', async () => {
        const payload = {
          recipient: 'user@example.com',
          type: 'email',
          subject: 'Integration Test Subject',
          body: 'Integration test email body',
        };

        const res = await request(app)
          .post('/api/notifications')
          .set('Content-Type', 'application/json')
          .send(payload);

        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({
          recipient: payload.recipient,
          type: NotificationType.EMAIL,
          subject: payload.subject,
          body: payload.body,
          status: 'sent',
        });
        expect(res.body.id).toBeDefined();
        expect(typeof res.body.id).toBe('string');
      });

      it('should persist the notification document in MongoDB after successful POST', async () => {
        const payload = {
          recipient: 'persist@example.com',
          type: 'email',
          subject: 'Persistence Check',
          body: 'Verifying DB persistence',
        };

        const res = await request(app)
          .post('/api/notifications')
          .set('Content-Type', 'application/json')
          .send(payload);

        expect(res.status).toBe(201);

        // Directly query MongoDB to verify the document was saved
        const dbDoc = await NotificationModel.findById(
          new mongoose.Types.ObjectId(res.body.id)
        );

        expect(dbDoc).not.toBeNull();
        expect(dbDoc?.recipient).toBe(payload.recipient);
        expect(dbDoc?.type).toBe(payload.type);
        expect(dbDoc?.subject).toBe(payload.subject);
        expect(dbDoc?.body).toBe(payload.body);
        expect(dbDoc?.status).toBe('sent');
        expect(dbDoc?.createdAt).toBeInstanceOf(Date);
      });

      it('should create an SMS notification without subject and return 201', async () => {
        const payload = {
          recipient: '+15551234567',
          type: 'sms',
          body: 'Your OTP is 987654',
        };

        const res = await request(app)
          .post('/api/notifications')
          .set('Content-Type', 'application/json')
          .send(payload);

        expect(res.status).toBe(201);
        expect(res.body.type).toBe(NotificationType.SMS);
        expect(res.body.status).toBe('sent');
        expect(res.body.subject).toBeUndefined();
      });

      it('response should include a status field set to "sent"', async () => {
        const res = await request(app)
          .post('/api/notifications')
          .send({
            recipient: 'status@example.com',
            type: 'email',
            subject: 'Status Check',
            body: 'Checking status field',
          });

        expect(res.body).toHaveProperty('status', 'sent');
      });

      it('response should NOT contain stack traces or internal MongoDB errors', async () => {
        const res = await request(app)
          .post('/api/notifications')
          .send({
            recipient: 'safe@example.com',
            type: 'email',
            subject: 'Safety Check',
            body: 'Checking for information leakage',
          });

        const bodyStr = JSON.stringify(res.body);
        expect(bodyStr).not.toContain('at Object.');
        expect(bodyStr).not.toContain('MongoError');
        expect(bodyStr).not.toContain('ValidationError');
        expect(bodyStr).not.toContain('/src/');
      });
    });

    describe('Validation Failures — 400 Bad Request', () => {
      it('should return 400 when recipient is missing', async () => {
        const res = await request(app)
          .post('/api/notifications')
          .send({ type: 'email', subject: 'Test', body: 'Test body' });

        expect(res.status).toBe(400);
        expect(res.body.message).toBe('Validation failed');
        expect(res.body.errors).toBeDefined();
        expect(Array.isArray(res.body.errors)).toBe(true);
        expect(res.body.errors.length).toBeGreaterThan(0);
      });

      it('should return 400 when body is missing', async () => {
        const res = await request(app)
          .post('/api/notifications')
          .send({ recipient: 'user@example.com', type: 'email', subject: 'Test' });

        expect(res.status).toBe(400);
        expect(res.body).toHaveProperty('errors');
        const errors: string[] = res.body.errors;
        expect(errors.some((e) => e.includes('body'))).toBe(true);
      });

      it('should return 400 when type is an invalid value', async () => {
        const res = await request(app)
          .post('/api/notifications')
          .send({
            recipient: 'user@example.com',
            type: 'push', // not a valid NotificationType
            body: 'Test body',
          });

        expect(res.status).toBe(400);
        expect(res.body).toHaveProperty('errors');
        const errors: string[] = res.body.errors;
        expect(errors.some((e) => e.includes('type'))).toBe(true);
      });

      it('should return 400 when type is "email" but subject is missing', async () => {
        const res = await request(app)
          .post('/api/notifications')
          .send({
            recipient: 'user@example.com',
            type: 'email',
            // subject intentionally omitted
            body: 'Email without subject',
          });

        expect(res.status).toBe(400);
        const errors: string[] = res.body.errors;
        expect(errors.some((e) => e.includes('subject'))).toBe(true);
      });

      it('should return 400 when all fields are missing', async () => {
        const res = await request(app)
          .post('/api/notifications')
          .send({});

        expect(res.status).toBe(400);
        expect(res.body.message).toBe('Validation failed');
        expect(Array.isArray(res.body.errors)).toBe(true);
        expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
      });

      it('should NOT persist any document to MongoDB on validation failure', async () => {
        await request(app)
          .post('/api/notifications')
          .send({ type: 'email', body: 'Missing recipient' }); // invalid

        const count = await NotificationModel.countDocuments();
        expect(count).toBe(0);
      });
    });
  });

  // ─── GET /api/notifications ───────────────────────────────────────────────

  describe('GET /api/notifications', () => {
    /**
     * Seeds the database with n notifications via the API.
     */
    async function seedViaApi(count: number): Promise<void> {
      for (let i = 0; i < count; i++) {
        await request(app)
          .post('/api/notifications')
          .send({
            recipient: `seed${i}@example.com`,
            type: i % 2 === 0 ? 'email' : 'sms',
            subject: i % 2 === 0 ? `Seed Subject ${i}` : undefined,
            body: `Seed notification body ${i}`,
          });
        // Small delay to ensure distinct timestamps
        await new Promise((r) => setTimeout(r, 10));
      }
    }

    it('should return 200 with empty data array when no notifications exist', async () => {
      const res = await request(app).get('/api/notifications');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data).toHaveLength(0);
    });

    it('should return 200 with all notifications and pagination metadata', async () => {
      await seedViaApi(3);

      const res = await request(app).get('/api/notifications');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(3);
      expect(res.body).toHaveProperty('totalItems', 3);
      expect(res.body).toHaveProperty('totalPages');
      expect(res.body).toHaveProperty('page');
      expect(res.body).toHaveProperty('limit');
    });

    it('should return exactly 2 records when limit=2 is requested', async () => {
      await seedViaApi(5);

      const res = await request(app).get('/api/notifications?page=1&limit=2');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.totalItems).toBe(5);
      expect(res.body.limit).toBe(2);
      expect(res.body.page).toBe(1);
    });

    it('should return the second page with correct records', async () => {
      await seedViaApi(5);

      const page1Res = await request(app).get('/api/notifications?page=1&limit=2');
      const page2Res = await request(app).get('/api/notifications?page=2&limit=2');

      expect(page1Res.body.data).toHaveLength(2);
      expect(page2Res.body.data).toHaveLength(2);

      // Pages must not share any IDs
      const page1Ids: string[] = page1Res.body.data.map((n: { id: string }) => n.id);
      const page2Ids: string[] = page2Res.body.data.map((n: { id: string }) => n.id);
      const overlap = page1Ids.filter((id) => page2Ids.includes(id));
      expect(overlap).toHaveLength(0);
    });

    it('should return notifications ordered by createdAt descending (newest first)', async () => {
      await seedViaApi(3);

      const res = await request(app).get('/api/notifications');

      const timestamps = res.body.data.map((n: { createdAt: string }) =>
        new Date(n.createdAt).getTime()
      );

      for (let i = 0; i < timestamps.length - 1; i++) {
        expect(timestamps[i]).toBeGreaterThanOrEqual(timestamps[i + 1]);
      }
    });

    it('should return totalPages as Math.ceil(totalItems / limit)', async () => {
      await seedViaApi(7);

      const res = await request(app).get('/api/notifications?page=1&limit=3');

      expect(res.body.totalItems).toBe(7);
      expect(res.body.totalPages).toBe(3); // Math.ceil(7/3) = 3
    });

    it('should cap limit at 100 when a value greater than 100 is requested', async () => {
      await seedViaApi(2);
      const res = await request(app).get('/api/notifications?page=1&limit=200');
      expect(res.status).toBe(200);
      expect(res.body.limit).toBe(100);
    });

    it('should default to page=1 and limit=10 when non-numeric query params are given', async () => {
      await seedViaApi(2);
      const res = await request(app).get('/api/notifications?page=abc&limit=xyz');
      expect(res.status).toBe(200);
      expect(res.body.page).toBe(1);
      expect(res.body.limit).toBe(10);
    });
  });

  // ─── Error Handling ───────────────────────────────────────────────────────

  describe('Error Handling', () => {
    it('should return 404 with JSON error when visiting a non-existent route', async () => {
      const res = await request(app).get('/api/non-existent-route');

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('should return 404 for a non-existent top-level route', async () => {
      const res = await request(app).get('/does-not-exist');

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    it('404 response should NOT contain stack traces', async () => {
      const res = await request(app).get('/api/unknown-endpoint');

      const bodyStr = JSON.stringify(res.body);
      expect(bodyStr).not.toContain('at Object.');
      expect(bodyStr).not.toContain('Error:');
    });
  });

  // ─── Health Check ─────────────────────────────────────────────────────────

  describe('GET /health', () => {
    it('should return 200 with service status', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.service).toBe('notification-service');
    });
  });
  // ─── Controller Error Paths (catch → next) ─────────────────────────────────

  describe('Controller error propagation', () => {
    it('should return 500 when the service throws an unexpected error on POST', async () => {
      // Import the singleton service and force it to throw
      const { notificationService } = await import('../../src/services/NotificationService');
      const spy = jest
        .spyOn(notificationService, 'processNotification')
        .mockRejectedValueOnce(new Error('Unexpected DB failure'));

      const res = await request(app)
        .post('/api/notifications')
        .send({
          recipient: 'error@example.com',
          type: 'email',
          subject: 'Error test',
          body: 'Triggering controller catch block',
        });

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
      // Must NOT expose internal error message
      expect(JSON.stringify(res.body)).not.toContain('Unexpected DB failure');
      expect(JSON.stringify(res.body)).not.toContain('at Object.');

      spy.mockRestore();
    });

    it('should return 500 when the service throws an unexpected error on GET', async () => {
      const { notificationService } = await import('../../src/services/NotificationService');
      const spy = jest
        .spyOn(notificationService, 'getNotifications')
        .mockRejectedValueOnce(new Error('Query timeout'));

      const res = await request(app).get('/api/notifications');

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
      expect(JSON.stringify(res.body)).not.toContain('Query timeout');

      spy.mockRestore();
    });
  });
});
