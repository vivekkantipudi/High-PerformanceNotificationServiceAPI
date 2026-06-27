import {
  NotificationRepository,
  notificationRepository,
  CreateNotificationDTO,
} from '../repositories/NotificationRepository';
import {
  INotification,
  INotificationPayload,
  IPaginatedResult,
  NotificationType,
} from '../models/types';

/**
 * NotificationService
 *
 * Encapsulates all business rules for the notification domain.
 * This class knows *what* to do (simulate dispatch, determine status).
 * It delegates *how* to persist data to the NotificationRepository.
 *
 * Dependencies are injected via constructor to enable unit testing with mocks.
 */
export class NotificationService {
  private repository: NotificationRepository;

  constructor(repository: NotificationRepository = notificationRepository) {
    this.repository = repository;
  }

  /**
   * Processes a notification request:
   * 1. Simulates dispatching via the appropriate channel provider
   * 2. Constructs the full DTO with determined status
   * 3. Persists the record via the repository
   *
   * @param payload - Validated notification payload from the controller
   * @returns The persisted notification entity
   */
  async processNotification(payload: INotificationPayload): Promise<INotification> {
    let status: 'sent' | 'failed' = 'sent';

    try {
      await this.simulateDispatch(payload);
    } catch (error) {
      // If the external dispatch simulation fails, record the failure
      status = 'failed';
      console.error('[NotificationService] Dispatch simulation failed:', error);
    }

    const dto: CreateNotificationDTO = {
      ...payload,
      status,
    };

    const notification = await this.repository.create(dto);
    console.log(
      `[NotificationService] Notification ${notification.id} recorded with status: ${status}`
    );

    return notification;
  }

  /**
   * Retrieves a paginated list of notifications.
   *
   * @param page  - 1-based page number (default: 1)
   * @param limit - Records per page (default: 10)
   * @returns Paginated result with metadata
   */
  async getNotifications(
    page: number = 1,
    limit: number = 10
  ): Promise<IPaginatedResult<INotification>> {
    const { data, total } = await this.repository.findPaginated(page, limit);

    return {
      data,
      totalItems: total,
      totalPages: Math.ceil(total / limit),
      page,
      limit,
    };
  }

  /**
   * Simulates dispatching a notification through an external provider.
   *
   * In production this would call AWS SES, Twilio, Firebase, etc.
   * For this implementation we simulate with a short async delay and console.log.
   * The function is async to accurately represent real-world I/O patterns.
   *
   * @param payload - The notification payload to dispatch
   */
  private async simulateDispatch(payload: INotificationPayload): Promise<void> {
    // Simulate network latency of an external API call
    await new Promise<void>((resolve) => setTimeout(resolve, 10));

    switch (payload.type) {
      case NotificationType.EMAIL:
        console.log(
          `[NotificationService] Dispatching EMAIL via SES → recipient: ${payload.recipient}, subject: "${payload.subject ?? '(no subject)'}", body length: ${payload.body.length} chars`
        );
        break;

      case NotificationType.SMS:
        console.log(
          `[NotificationService] Dispatching SMS via Twilio → recipient: ${payload.recipient}, body length: ${payload.body.length} chars`
        );
        break;

      /* istanbul ignore next */
      default:
        // TypeScript exhaustiveness check — this should never be reached
        // because the validation middleware filters unknown types before this point
        throw new Error(`Unsupported notification type: ${String(payload.type)}`);
    }

  }
}

// Export a singleton instance for use in controllers
export const notificationService = new NotificationService();
