import { z } from 'zod';
import { isValidTimeZone } from '../../common/utils/date.utils';

export const MESSAGE_MAX_LENGTH = 2000;
export const HISTORY_MAX_ITEMS = 20;
export const HISTORY_CONTENT_MAX_LENGTH = 8000;

export const chatLanguageSchema = z.enum(['es', 'en']);
export type ChatLanguage = z.infer<typeof chatLanguageSchema>;
export const DEFAULT_CHAT_LANGUAGE: ChatLanguage = 'es';

export const chatHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(HISTORY_CONTENT_MAX_LENGTH),
});

/** `POST /v1/chat`, sent by mincome-backend. */
export const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH),
  /** Previous turns of the conversation, oldest first. */
  history: z.array(chatHistoryItemSchema).max(HISTORY_MAX_ITEMS).default([]),
  timeZone: z
    .string()
    .refine(isValidTimeZone, 'Zona horaria IANA inválida')
    .optional(),
  /** The user's today; wins over `timeZone`. */
  today: z.iso.date().optional(),
  /** Language in which Piggy should respond (`'es'` by default). */
  language: chatLanguageSchema.optional(),
});

export type ChatRequestDto = z.infer<typeof chatRequestSchema>;
export type ChatHistoryItem = z.infer<typeof chatHistoryItemSchema>;
