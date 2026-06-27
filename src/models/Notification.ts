import { Schema, model, Document } from 'mongoose';
import { INotification, NotificationType } from './types';

/**
 * Mongoose Document interface merging INotification with Mongoose's Document type.
 * We omit 'id' from INotification because Mongoose provides its own virtual 'id'
 * getter from '_id', so we avoid type conflicts.
 */
export interface NotificationDocument extends Omit<INotification, 'id'>, Document {
  id: string; // Mongoose virtual getter — maps _id to id
}

/**
 * Mongoose Schema for persisting notifications.
 * Mirrors the INotification interface with runtime validation.
 */
const NotificationSchema = new Schema<NotificationDocument>(
  {
    recipient: {
      type: String,
      required: [true, 'Recipient is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: {
        values: Object.values(NotificationType),
        message: `Type must be one of: ${Object.values(NotificationType).join(', ')}`,
      },
      required: [true, 'Notification type is required'],
    },
    subject: {
      type: String,
      trim: true,
      default: undefined,
    },
    body: {
      type: String,
      required: [true, 'Body is required'],
    },
    status: {
      type: String,
      enum: ['pending', 'sent', 'failed'],
      default: 'pending',
    },
  },
  {
    // Automatically manages createdAt and updatedAt timestamps
    timestamps: true,
    // Enable virtual 'id' field so _id is serialized as 'id' in JSON
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret['_id'];
        delete ret['__v'];
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

// Index for efficient descending timestamp queries (used in GET /api/notifications)
NotificationSchema.index({ createdAt: -1 });

export const NotificationModel = model<NotificationDocument>(
  'Notification',
  NotificationSchema
);
