import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';

export interface HealthStatus {
  status: 'ok';
  service: string;
  uptimeSeconds: number;
}

@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthStatus {
    return {
      status: 'ok',
      service: 'mincome-ai-wrapper',
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
