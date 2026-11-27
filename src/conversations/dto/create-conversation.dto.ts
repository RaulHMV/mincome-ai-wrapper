import { z } from 'zod';

export const createConversationSchema = z.strictObject({
  title: z.string().trim().min(1).max(100).optional(),
});

export type CreateConversationDto = z.infer<typeof createConversationSchema>;

export const conversationIdSchema = z.uuid();
