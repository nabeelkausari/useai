import { Controller, Get, Query, Param, Patch, Body, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminGuard } from './admin.guard';

@Controller('api/admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  async getDashboard() {
    return this.adminService.getDashboard();
  }

  @Get('users')
  async getUsers(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.adminService.getUsers(
      parseInt(limit || '50', 10),
      parseInt(offset || '0', 10),
    );
  }

  @Get('sessions')
  async getSessions(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.adminService.getSessions(
      parseInt(limit || '50', 10),
      parseInt(offset || '0', 10),
    );
  }

  @Get('milestones')
  async getMilestones(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('flagged') flagged?: string,
  ) {
    return this.adminService.getMilestones(
      parseInt(limit || '50', 10),
      parseInt(offset || '0', 10),
      flagged === 'true',
    );
  }

  @Patch('milestones/:id/flag')
  async flagMilestone(
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.adminService.flagMilestone(id, body.reason);
  }

  @Get('syncs')
  async getSyncs(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.adminService.getSyncs(
      parseInt(limit || '50', 10),
      parseInt(offset || '0', 10),
    );
  }

  @Get('analytics')
  async getAnalytics() {
    return this.adminService.getAnalytics();
  }

  @Get('alerts')
  async getAlerts(
    @Query('limit') limit?: string,
    @Query('dismissed') dismissed?: string,
  ) {
    return this.adminService.getAlerts(
      parseInt(limit || '50', 10),
      dismissed === 'true',
    );
  }

  @Get('leaderboard')
  async getLeaderboard(
    @Query('dimension') dimension?: string,
    @Query('scope') scope?: string,
  ) {
    return this.adminService.getLeaderboard(
      dimension || 'hours',
      scope || 'global',
    );
  }

  @Get('health')
  async getHealth() {
    return this.adminService.getSystemHealth();
  }
}
