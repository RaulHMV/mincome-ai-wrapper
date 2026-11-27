import { z } from 'zod';

export const MESSAGE_MAX_LENGTH = 1000;

export const sendMessageSchema = z.strictObject({
  message: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH),
  conversationId: z.uuid().optional(),
});

export type SendMessageDto = z.infer<typeof sendMessageSchema>;
