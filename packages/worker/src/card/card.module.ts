import { Module } from '@nestjs/common';
import { CardProcessor } from './card.processor';
import { CardService } from './card.service';

@Module({
  providers: [CardProcessor, CardService],
  exports: [CardService],
})
export class CardModule {}
