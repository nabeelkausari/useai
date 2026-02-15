import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { RenderService } from './render.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('api/render')
@UseGuards(JwtAuthGuard)
export class RenderController {
  constructor(private readonly renderService: RenderService) {}

  @Post('card')
  async renderCard(
    @CurrentUser() user: { sub: string },
    @Body() body: { type?: string; theme?: string },
  ) {
    return this.renderService.enqueueRender(user.sub, body);
  }
}
