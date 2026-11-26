import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { StudyService } from './study.service.js';

@Controller()
export class HealthController {
  constructor(private readonly study: StudyService) {}

  @Get('healthz')
  health() {
    return { status: 'ok' };
  }

  @Get('readyz')
  readiness() {
    if (!this.study.isReady()) throw new ServiceUnavailableException('Waiting for study data.');
    return { status: 'ready' };
  }
}
