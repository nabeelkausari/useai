import { Injectable, Logger } from '@nestjs/common';
import satori from 'satori';
import sharp from 'sharp';
import { ShareCard } from './templates/share-card';
import type { RenderCardJobData } from './card.processor';

@Injectable()
export class CardService {
  private readonly logger = new Logger(CardService.name);

  async generateCard(data: RenderCardJobData): Promise<Buffer> {
    this.logger.log(`Generating card for user ${data.userId}`);

    const element = ShareCard(data);

    const svg = await satori(element, {
      width: 1200,
      height: 630,
      fonts: [],
    });

    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    return png;
  }
}
