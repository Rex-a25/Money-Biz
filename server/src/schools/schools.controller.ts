import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { Request } from 'express';
import { SchoolsService, OnboardSchoolResult } from './schools.service';
import { OnboardSchoolDto } from './dto/onboard-school.dto';
import { Public } from '../auth/decorators/public.decorator';
import { Throttle } from '../auth/decorators/throttle.decorator';
import { TenantScoped } from '../auth/decorators/tenant-scoped.decorator';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard';
import { CurrentSchool } from '../auth/decorators/current-school.decorator';
import type { School } from '@prisma/client';

@Controller('schools')
export class SchoolsController {
  constructor(private readonly schoolsService: SchoolsService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('onboard')
  @HttpCode(HttpStatus.CREATED)
  async onboardSchool(
    @Body() dto: OnboardSchoolDto,
    @Req() req: Request,
  ): Promise<OnboardSchoolResult> {
    const authenticatedUser = (req as any).user;
    const clientMetadata = {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };

    return this.schoolsService.onboardSchool(
      dto,
      authenticatedUser?.id,
      clientMetadata,
    );
  }

  @TenantScoped()
  @UseGuards(TenantContextGuard)
  @Get(':schoolId')
  async getSchoolProfile(
    @CurrentSchool() school: School,
  ): Promise<School> {
    return school;
  }
}
