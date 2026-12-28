import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISupportTicket extends Document {
  userId?: Types.ObjectId;
  name: string;
  email: string;
  subject: string;
  category: 'billing' | 'technical' | 'safety' | 'account' | 'general';
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high';
  adminReply?: string;
  assignedTo?: Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    name: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, maxlength: 160 },
    subject: { type: String, required: true, maxlength: 160 },
    category: {
      type: String,
      enum: ['billing', 'technical', 'safety', 'account', 'general'],
      default: 'general',
    },
    message: { type: String, required: true, maxlength: 2500 },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    adminReply: { type: String, maxlength: 2500 },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

supportTicketSchema.index({ status: 1, createdAt: -1 });

export const SupportTicket = mongoose.model<ISupportTicket>('SupportTicket', supportTicketSchema);
