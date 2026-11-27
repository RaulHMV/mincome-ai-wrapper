import { ConfigService } from '@nestjs/config';
import { Env } from './env.schema';

/**
 * ConfigService typed against the validated environment, so
 * `config.get('PORT', { infer: true })` returns `number`, not `unknown`.
 */
export type AppConfigService = ConfigService<Env, true>;
