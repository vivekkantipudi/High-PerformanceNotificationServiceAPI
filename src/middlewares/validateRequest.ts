import { Request, Response, NextFunction } from 'express';
import { z, ZodError } from 'zod';
import { NotificationType } from '../models/types';

/**
 * Zod validation schema for the notification creation payload.
 *
 * Benefits over manual validation:
 * - Types are inferred directly from the schema (DRY principle)
 * - Rich error messages pinpoint exactly which field failed and why
 * - subject is conditionally required when type === 'email' via superRefine
 */
export const notificationSchema = z
  .object({
    recipient: z
      .string({ required_error: 'recipient is required' })
      .min(1, 'recipient cannot be empty')
      .trim(),

    type: z.enum([NotificationType.EMAIL, NotificationType.SMS], {
      required_error: 'type is required',
      invalid_type_error: `type must be one of: ${Object.values(NotificationType).join(', ')}`,
    }),

    subject: z.string().min(1, 'subject cannot be empty').trim().optional(),

    body: z
      .string({ required_error: 'body is required' })
      .min(1, 'body cannot be empty'),
  })
  .superRefine((data, ctx) => {
    // Conditional validation: subject is required for email notifications
    if (data.type === NotificationType.EMAIL && !data.subject) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['subject'],
        message: 'subject is required when type is "email"',
      });
    }
  });

// Infer the TypeScript type from the schema — single source of truth
export type NotificationSchemaInput = z.infer<typeof notificationSchema>;

/**
 * Express middleware that validates req.body against the notification schema.
 *
 * On success: attaches the parsed (and trimmed) data to req.body and calls next()
 * On failure: immediately responds with 400 and a structured errors array
 */
export function validateRequest(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const result = notificationSchema.safeParse(req.body);

  if (!result.success) {
    const errors = formatZodErrors(result.error);
    res.status(400).json({
      message: 'Validation failed',
      errors,
    });
    return;
  }

  // Replace req.body with the parsed, sanitized data
  req.body = result.data;
  next();
}

/**
 * Converts a ZodError into a flat, human-readable array of error strings.
 * e.g. ['recipient: recipient is required', 'subject: subject is required when type is "email"']
 */
function formatZodErrors(error: ZodError): string[] {
  return error.issues.map((issue) => {
    const field = issue.path.length > 0 ? issue.path.join('.') : 'request';
    return `${field}: ${issue.message}`;
  });
}
