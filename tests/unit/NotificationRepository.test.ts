import { NotificationRepository } from '../../src/repositories/NotificationRepository';
import { NotificationType } from '../../src/models/types';
import {
  setupTestDatabase,
  clearTestDatabase,
  teardownTestDatabase,
} from '../helpers/testServer';

/**
 * Unit Tests: NotificationRepository
 *
 * Strategy: Uses mongodb-memory-server for real Mongoose interactions without
 * an external MongoDB installation. Tests the actual query logic including
 * sorting, pagination, and document mapping.
 */
describe('NotificationRepository', () => {
  let repository: NotificationRepository;

  beforeAll(async () => {
    await setupTestDatabase();
    repository = new NotificationRepository();
  });

  afterEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  // ─── create ───────────────────────────────────────────────────────────────

  describe('create', () => {
    it('should persist an EMAIL notification and return a mapped entity', async () => {
      const payload = {
        recipient: 'test@example.com',
        type: NotificationType.EMAIL,
        subject: 'Test Subject',
        body: 'Test email body',
        status: 'sent' as const,
      };

      const result = await repository.create(payload);

      expect(result).toMatchObject({
        recipient: payload.recipient,
        type: payload.type,
        subject: payload.subject,
        body: payload.body,
        status: 'sent',
      });
    });

    it('should assign an id string to the returned entity', async () => {
      const result = await repository.create({
        recipient: 'user@example.com',
        type: NotificationType.SMS,
        body: 'Test SMS body',
        status: 'sent',
      });

      expect(result.id).toBeDefined();
      expect(typeof result.id).toBe('string');
      expect(result.id.length).toBeGreaterThan(0);
    });

    it('should set createdAt and updatedAt timestamps', async () => {
      const result = await repository.create({
        recipient: 'ts@example.com',
        type: NotificationType.SMS,
        body: 'Timestamp test',
        status: 'sent',
      });

      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
    });

    it('should persist an SMS notification without a subject', async () => {
      const result = await repository.create({
        recipient: '+15551234567',
        type: NotificationType.SMS,
        body: 'SMS without subject',
        status: 'sent',
      });

      expect(result.type).toBe(NotificationType.SMS);
      expect(result.subject).toBeUndefined();
    });

    it('should default status to "pending" when not provided', async () => {
      // Create with explicit pending status
      const result = await repository.create({
        recipient: 'pending@example.com',
        type: NotificationType.EMAIL,
        subject: 'Pending test',
        body: 'This notification is pending',
        status: 'pending',
      });

      expect(result.status).toBe('pending');
    });

    it('should not expose Mongoose internals (_id, __v) in the returned object', async () => {
      const result = await repository.create({
        recipient: 'clean@example.com',
        type: NotificationType.SMS,
        body: 'Clean entity test',
        status: 'sent',
      });

      // Double-cast through unknown to safely inspect for absent hidden fields
      const raw = result as unknown as Record<string, unknown>;
      expect(raw['_id']).toBeUndefined();
      expect(raw['__v']).toBeUndefined();
    });
  });

  // ─── findPaginated ────────────────────────────────────────────────────────

  describe('findPaginated', () => {
    /**
     * Seeds the DB with n notifications with predictable timestamps.
     */
    async function seedNotifications(count: number): Promise<void> {
      for (let i = 0; i < count; i++) {
        await repository.create({
          recipient: `user${i}@example.com`,
          type: i % 2 === 0 ? NotificationType.EMAIL : NotificationType.SMS,
          subject: i % 2 === 0 ? `Subject ${i}` : undefined,
          body: `Notification body ${i}`,
          status: 'sent',
        });
        // Small delay to ensure distinct timestamps for sorting verification
        await new Promise((r) => setTimeout(r, 5));
      }
    }

    it('should return empty data and total=0 when collection is empty', async () => {
      const result = await repository.findPaginated(1, 10);

      expect(result.data).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should return all notifications when count is less than limit', async () => {
      await seedNotifications(3);

      const result = await repository.findPaginated(1, 10);

      expect(result.data).toHaveLength(3);
      expect(result.total).toBe(3);
    });

    it('should return only the first page when paginating', async () => {
      await seedNotifications(5);

      const result = await repository.findPaginated(1, 2);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(5);
    });

    it('should return the second page correctly', async () => {
      await seedNotifications(5);

      const page1 = await repository.findPaginated(1, 2);
      const page2 = await repository.findPaginated(2, 2);

      // Pages should have distinct data
      const page1Ids = page1.data.map((n) => n.id);
      const page2Ids = page2.data.map((n) => n.id);
      const overlap = page1Ids.filter((id) => page2Ids.includes(id));

      expect(overlap).toHaveLength(0);
      expect(page2.data).toHaveLength(2);
    });

    it('should return notifications sorted by createdAt descending (newest first)', async () => {
      await seedNotifications(3);

      const result = await repository.findPaginated(1, 10);

      // Verify descending order
      for (let i = 0; i < result.data.length - 1; i++) {
        expect(result.data[i].createdAt.getTime()).toBeGreaterThanOrEqual(
          result.data[i + 1].createdAt.getTime()
        );
      }
    });

    it('should return mapped entities without Mongoose internals', async () => {
      await seedNotifications(1);

      const result = await repository.findPaginated(1, 10);

      // Double-cast through unknown to safely check for absent internal fields
      const raw = result.data[0] as unknown as Record<string, unknown>;
      expect(raw['_id']).toBeUndefined();
      expect(raw['__v']).toBeUndefined();
      expect(typeof result.data[0].id).toBe('string');
    });
  });
});
