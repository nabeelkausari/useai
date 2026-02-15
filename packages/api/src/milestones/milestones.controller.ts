import { Controller, Post, Get, Body, Query, UseGuards } from '@nestjs/common';
import { MilestonesService } from './milestones.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('api')
@UseGuards(JwtAuthGuard)
export class MilestonesController {
  constructor(private readonly milestonesService: MilestonesService) {}

  @Post('publish')
  async publish(
    @CurrentUser() user: { sub: string },
    @Body() body: { milestones: unknown[] },
  ) {
    return this.milestonesService.publish(user.sub, body.milestones);
  }

  @Get('milestones')
  async list(
    @CurrentUser() user: { sub: string },
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.milestonesService.list(
      user.sub,
      parseInt(limit || '50', 10),
      parseInt(offset || '0', 10),
    );
  }
}
