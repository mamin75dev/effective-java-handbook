import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { StudyController } from './study.controller.js';
import { StudyService } from './study.service.js';

@Module({
  controllers: [HealthController, StudyController],
  providers: [StudyService],
})
export class AppModule {}
