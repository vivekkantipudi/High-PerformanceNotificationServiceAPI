import { NotificationModel, NotificationDocument } from '../models/Notification';
import { INotification, INotificationPayload, NotificationStatus } from '../models/types';

/**
 * Data Transfer Object for creating a notification.
 * Combines the validated payload with the server-assigned status.
 */
export interface CreateNotificationDTO extends INotificationPayload {
  status: NotificationStatus;
}

/**
 * Maps a Mongoose NotificationDocument to a clean INotification domain object.
 * This ensures Mongoose internals never leak into the service or controller layers.
 */
function mapDocumentToEntity(doc: NotificationDocument): INotification {
  const obj = doc.toJSON() as INotification & { _id?: unknown; __v?: unknown };
  return {
    id: doc.id as string,
    recipient: obj.recipient,
    type: obj.type,
    subject: obj.subject,
    body: obj.body,
    status: obj.status,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
}

/**
 * NotificationRepository
 *
 * Abstracts all MongoDB interactions from the rest of the application.
 * The service layer only depends on this class's interface — if we migrate
 * to a different database, only this file changes.
 */
export class NotificationRepository {
  /**
   * Persists a new notification document to MongoDB.
   * @param payload - Validated notification data with assigned status
   * @returns The created notification as a domain entity
   */
  async create(payload: CreateNotificationDTO): Promise<INotification> {
    const doc = await NotificationModel.create(payload);
    return mapDocumentToEntity(doc);
  }

  /**
   * Retrieves a paginated list of notifications, ordered newest-first.
   * @param page  - 1-based page number
   * @param limit - Number of records per page
   * @returns Paginated result with domain entities and total count
   */
  async findPaginated(
    page: number,
    limit: number
  ): Promise<{ data: INotification[]; total: number }> {
    const skip = (page - 1) * limit;

    const [docs, total] = await Promise.all([
      NotificationModel.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      NotificationModel.countDocuments(),
    ]);

    return {
      data: docs.map(mapDocumentToEntity),
      total,
    };
  }
}

// Export a singleton instance for use throughout the application
export const notificationRepository = new NotificationRepository();
