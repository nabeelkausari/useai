import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { KeysService } from './keys.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('api/keys')
@UseGuards(JwtAuthGuard)
export class KeysController {
  constructor(private readonly keysService: KeysService) {}

  @Post('register')
  async registerPublicKey(
    @CurrentUser() user: { sub: string },
    @Body() body: { public_key_pem: string },
  ) {
    return this.keysService.registerPublicKey(user.sub, body.public_key_pem);
  }
}
