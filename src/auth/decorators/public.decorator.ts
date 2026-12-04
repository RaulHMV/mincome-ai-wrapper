import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Skips JWT validation for the decorated route or controller. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
