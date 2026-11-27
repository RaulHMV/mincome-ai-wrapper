import { z } from 'zod';

export const PAGE_SIZE = 20;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(PAGE_SIZE),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
