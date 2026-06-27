/**
 * Domain type definitions for the Notification Service.
 * These interfaces serve as the single source of truth for all data shapes.
 */

/**
 * Supported notification channel types.
 */
export enum NotificationType {
  EMAIL = 'email',
  SMS = 'sms',
}

/**
 * Status of a notification in its lifecycle.
 */
export type NotificationStatus = 'pending' | 'sent' | 'failed';

/**
 * The validated payload accepted by the API for creating a notification.
 * - subject is required when type is EMAIL, optional for SMS.
 */
export interface INotificationPayload {
  recipient: string;
  type: NotificationType;
  subject?: string;
  body: string;
}

/**
 * The full notification entity as persisted in MongoDB and returned by the API.
 * Extends the payload with server-assigned fields.
 */
export interface INotification extends INotificationPayload {
  id: string;
  status: NotificationStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Paginated response shape returned by the GET /api/notifications endpoint.
 */
export interface IPaginatedResult<T> {
  data: T[];
  totalItems: number;
  totalPages: number;
  page: number;
  limit: number;
}

/**
 * Standard error response shape.
 */
export interface IErrorResponse {
  message: string;
  errors?: string[];
}
