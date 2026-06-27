import { NotificationService } from '../../src/services/NotificationService';
import { NotificationRepository } from '../../src/repositories/NotificationRepository';
import { NotificationType, INotification } from '../../src/models/types';

/**
 * Unit Tests: NotificationService
 *
 * Strategy: The NotificationRepository is fully mocked with jest.fn().
 * This means these tests run instantly with zero database involvement,
 * and isolate the service's business logic completely.
 */
describe('NotificationService', () => {
  let service: NotificationService;
  let mockRepository: jest.Mocked<NotificationRepository>;

  // A reusable mock notification that the repository will "return"
  const mockCreatedNotification: INotification = {
    id: 'mock-id-12345',
    recipient: 'test@example.com',
    type: NotificationType.EMAIL,
    subject: 'Unit Test Subject',
    body: 'Unit test notification body',
    status: 'sent',
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
  };

  beforeEach(() => {
    // Create a mock repository where every method is a jest spy
    mockRepository = {
      create: jest.fn(),
      findPaginated: jest.fn(),
    } as jest.Mocked<NotificationRepository>;

    // Inject the mock repository into the service
    service = new NotificationService(mockRepository);

    // Suppress console output during tests for cleaner output
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ─── processNotification ──────────────────────────────────────────────────

  describe('processNotification', () => {
    describe('EMAIL notifications', () => {
      const emailPayload = {
        recipient: 'user@example.com',
        type: NotificationType.EMAIL,
        subject: 'Welcome to the platform',
        body: 'Hello, welcome aboard!',
      };

      it('should call repository.create exactly once with status "sent" on success', async () => {
        mockRepository.create.mockResolvedValueOnce(mockCreatedNotification);

        await service.processNotification(emailPayload);

        expect(mockRepository.create).toHaveBeenCalledTimes(1);
        expect(mockRepository.create).toHaveBeenCalledWith(
          expect.objectContaining({
            recipient: emailPayload.recipient,
            type: NotificationType.EMAIL,
            subject: emailPayload.subject,
            body: emailPayload.body,
            status: 'sent',
          })
        );
      });

      it('should return the notification entity returned by the repository', async () => {
        mockRepository.create.mockResolvedValueOnce(mockCreatedNotification);

        const result = await service.processNotification(emailPayload);

        expect(result).toEqual(mockCreatedNotification);
      });

      it('should include the id and status fields in the returned entity', async () => {
        mockRepository.create.mockResolvedValueOnce(mockCreatedNotification);

        const result = await service.processNotification(emailPayload);

        expect(result).toHaveProperty('id');
        expect(result).toHaveProperty('status', 'sent');
      });

      it('should record status as "failed" when dispatch simulation throws', async () => {
        // Simulate the repository returning a failed notification
        const failedNotification: INotification = {
          ...mockCreatedNotification,
          status: 'failed',
        };
        mockRepository.create.mockResolvedValueOnce(failedNotification);

        // Cast through unknown first to satisfy strict TS checks on private member spy
        type ServiceWithPrivate = {
          simulateDispatch: (payload: unknown) => Promise<void>;
        };
        const simulateSpy = jest
          .spyOn(service as unknown as ServiceWithPrivate, 'simulateDispatch')
          .mockRejectedValueOnce(new Error('SES provider unavailable') as never);

        const result = await service.processNotification(emailPayload);

        expect(mockRepository.create).toHaveBeenCalledWith(
          expect.objectContaining({ status: 'failed' })
        );
        expect(result.status).toBe('failed');
        simulateSpy.mockRestore();
      });
    });

    describe('SMS notifications', () => {
      const smsPayload = {
        recipient: '+15551234567',
        type: NotificationType.SMS,
        body: 'Your verification code is 123456',
      };

      const mockSmsNotification: INotification = {
        id: 'sms-mock-id',
        recipient: '+15551234567',
        type: NotificationType.SMS,
        body: 'Your verification code is 123456',
        status: 'sent',
        createdAt: new Date('2024-01-01T00:00:00Z'),
        updatedAt: new Date('2024-01-01T00:00:00Z'),
      };

      it('should call repository.create exactly once for SMS without subject', async () => {
        mockRepository.create.mockResolvedValueOnce(mockSmsNotification);

        await service.processNotification(smsPayload);

        expect(mockRepository.create).toHaveBeenCalledTimes(1);
        expect(mockRepository.create).toHaveBeenCalledWith(
          expect.objectContaining({
            recipient: smsPayload.recipient,
            type: NotificationType.SMS,
            body: smsPayload.body,
            status: 'sent',
          })
        );
      });

      it('should return the persisted SMS notification entity', async () => {
        mockRepository.create.mockResolvedValueOnce(mockSmsNotification);

        const result = await service.processNotification(smsPayload);

        expect(result.type).toBe(NotificationType.SMS);
        expect(result.status).toBe('sent');
        expect(result.subject).toBeUndefined();
      });
    });
  });

  // ─── getNotifications ─────────────────────────────────────────────────────

  describe('getNotifications', () => {
    const mockNotifications: INotification[] = [
      {
        id: 'id-1',
        recipient: 'a@example.com',
        type: NotificationType.EMAIL,
        subject: 'Subject 1',
        body: 'Body 1',
        status: 'sent',
        createdAt: new Date('2024-01-02'),
        updatedAt: new Date('2024-01-02'),
      },
      {
        id: 'id-2',
        recipient: 'b@example.com',
        type: NotificationType.SMS,
        body: 'Body 2',
        status: 'sent',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-01'),
      },
    ];

    it('should call repository.findPaginated with correct page and limit', async () => {
      mockRepository.findPaginated.mockResolvedValueOnce({
        data: mockNotifications,
        total: 2,
      });

      await service.getNotifications(2, 5);

      expect(mockRepository.findPaginated).toHaveBeenCalledTimes(1);
      expect(mockRepository.findPaginated).toHaveBeenCalledWith(2, 5);
    });

    it('should use default page=1 and limit=10 when no args provided', async () => {
      mockRepository.findPaginated.mockResolvedValueOnce({ data: [], total: 0 });

      await service.getNotifications();

      expect(mockRepository.findPaginated).toHaveBeenCalledWith(1, 10);
    });

    it('should return correctly computed pagination metadata', async () => {
      mockRepository.findPaginated.mockResolvedValueOnce({
        data: mockNotifications,
        total: 25,
      });

      const result = await service.getNotifications(2, 10);

      expect(result.totalItems).toBe(25);
      expect(result.totalPages).toBe(3); // Math.ceil(25 / 10)
      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
      expect(result.data).toHaveLength(2);
    });

    it('should return empty data array when no notifications exist', async () => {
      mockRepository.findPaginated.mockResolvedValueOnce({ data: [], total: 0 });

      const result = await service.getNotifications(1, 10);

      expect(result.data).toEqual([]);
      expect(result.totalItems).toBe(0);
      expect(result.totalPages).toBe(0);
    });
  });
});
