import { Request, Response, NextFunction } from 'express';
import { notificationService, NotificationService } from '../services/NotificationService';
import { INotificationPayload } from '../models/types';

/**
 * NotificationController
 *
 * Handles HTTP protocol concerns only:
 * - Extracts and parses data from req (body, query params)
 * - Delegates business logic to NotificationService
 * - Translates results back into HTTP responses
 *
 * The controller never contains business rules or DB queries.
 * It is the thinnest possible layer between HTTP and application logic.
 */
export class NotificationController {
  private service: NotificationService;

  constructor(service: NotificationService = notificationService) {
    this.service = service;
  }

  /**
   * POST /api/notifications
   *
   * Creates and dispatches a new notification.
   * Expects req.body to have already been validated by validateRequest middleware.
   *
   * @returns 201 Created with the persisted notification object
   */
  createNotification = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const payload = req.body as INotificationPayload;
      const notification = await this.service.processNotification(payload);

      res.status(201).json(notification);
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/notifications
   *
   * Retrieves a paginated list of notifications, ordered newest-first.
   *
   * Query parameters:
   *   - page  (number, default: 1)
   *   - limit (number, default: 10)
   *
   * @returns 200 OK with { data, totalItems, totalPages, page, limit }
   */
  getNotifications = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // Parse and sanitize pagination query params with safe defaults
      const page = Math.max(1, parseInt(String(req.query.page ?? '1'), 10) || 1);
      const limit = Math.min(
        100, // Maximum limit cap to prevent excessive DB loads
        Math.max(1, parseInt(String(req.query.limit ?? '10'), 10) || 10)
      );

      const result = await this.service.getNotifications(page, limit);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}

// Export a singleton instance for routing
export const notificationController = new NotificationController();
