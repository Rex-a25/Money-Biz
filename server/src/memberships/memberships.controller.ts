import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { Request } from 'express';
import { SchoolRole } from '@prisma/client';
import { MembershipsService } from './memberships.service';
import { InviteStaffDto } from './dto/invite-staff.dto';
import { InviteParentDto } from './dto/invite-parent.dto';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { UpdateMembershipRoleDto } from './dto/update-membership-role.dto';
import { TenantScoped } from '../auth/decorators/tenant-scoped.decorator';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Permission } from '../auth/constants/permissions.constant';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Throttle } from '../auth/decorators/throttle.decorator';

@Controller()
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @TenantScoped()
  @UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STAFF_INVITE)
  @Post('schools/:schoolId/memberships/invite-staff')
  @HttpCode(HttpStatus.CREATED)
  async inviteStaff(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: InviteStaffDto,
    @Req() req: Request,
  ) {
    const clientMetadata = {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };
    return this.membershipsService.inviteStaff(
      schoolId,
      adminUserId,
      dto,
      clientMetadata,
    );
  }

  @TenantScoped()
  @UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STAFF_INVITE)
  @Post('schools/:schoolId/memberships/invite-parent')
  @HttpCode(HttpStatus.CREATED)
  async inviteParent(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: InviteParentDto,
    @Req() req: Request,
  ) {
    const clientMetadata = {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };
    return this.membershipsService.inviteParent(
      schoolId,
      adminUserId,
      dto,
      clientMetadata,
    );
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('memberships/accept-invitation')
  @HttpCode(HttpStatus.OK)
  async acceptInvitation(
    @CurrentUser('id') userId: string,
    @Body() dto: AcceptInvitationDto,
    @Req() req: Request,
  ) {
    const clientMetadata = {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };
    return this.membershipsService.acceptInvitation(
      dto.token,
      userId,
      clientMetadata,
    );
  }

  @TenantScoped()
  @UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STAFF_READ)
  @Get('schools/:schoolId/memberships')
  async getSchoolMemberships(
    @Param('schoolId') schoolId: string,
  ) {
    return this.membershipsService.getSchoolMemberships(schoolId);
  }

  @TenantScoped()
  @UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STAFF_UPDATE)
  @Patch('schools/:schoolId/memberships/:membershipId/suspend')
  async suspendMembership(
    @Param('schoolId') schoolId: string,
    @Param('membershipId') membershipId: string,
    @CurrentUser('id') adminUserId: string,
    @Body('reason') reason: string,
    @Req() req: Request,
  ) {
    const clientMetadata = {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };
    return this.membershipsService.suspendMembership(
      schoolId,
      adminUserId,
      membershipId,
      reason,
      clientMetadata,
    );
  }

  @TenantScoped()
  @UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STAFF_UPDATE)
  @Patch('schools/:schoolId/memberships/:membershipId/reactivate')
  async reactivateMembership(
    @Param('schoolId') schoolId: string,
    @Param('membershipId') membershipId: string,
    @CurrentUser('id') adminUserId: string,
    @Req() req: Request,
  ) {
    const clientMetadata = {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };
    return this.membershipsService.reactivateMembership(
      schoolId,
      adminUserId,
      membershipId,
      clientMetadata,
    );
  }

  @TenantScoped()
  @UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STAFF_UPDATE)
  @Patch('schools/:schoolId/memberships/:membershipId/deactivate')
  async deactivateMembership(
    @Param('schoolId') schoolId: string,
    @Param('membershipId') membershipId: string,
    @CurrentUser('id') adminUserId: string,
    @Body('reason') reason: string,
    @Req() req: Request,
  ) {
    const clientMetadata = {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };
    return this.membershipsService.deactivateMembership(
      schoolId,
      adminUserId,
      membershipId,
      reason,
      clientMetadata,
    );
  }

  @TenantScoped()
  @UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STAFF_UPDATE)
  @Patch('schools/:schoolId/memberships/:membershipId/role')
  async updateMembershipRole(
    @Param('schoolId') schoolId: string,
    @Param('membershipId') membershipId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: UpdateMembershipRoleDto,
    @Req() req: Request,
  ) {
    const clientMetadata = {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };
    return this.membershipsService.updateMembershipRole(
      schoolId,
      adminUserId,
      membershipId,
      dto.role,
      clientMetadata,
    );
  }
}
