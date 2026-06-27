import { Router } from 'express';
import { notificationController } from '../controllers/NotificationController';
import { validateRequest } from '../middlewares/validateRequest';

const router = Router();

/**
 * POST /api/notifications
 *
 * Pipeline:
 * 1. validateRequest  — Validates payload with Zod, returns 400 on failure
 * 2. createNotification — Dispatches and persists the notification, returns 201
 */
router.post('/', validateRequest, notificationController.createNotification);

/**
 * GET /api/notifications
 *
 * Accepts query params: ?page=1&limit=10
 * Returns paginated list ordered by createdAt descending.
 */
router.get('/', notificationController.getNotifications);

export default router;
