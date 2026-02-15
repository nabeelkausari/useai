import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CardService } from './card.service';

export interface RenderCardJobData {
  userId: string;
  username: string;
  totalSessions: number;
  totalTokens: number;
  topModels: string[];
  streak: number;
}

@Processor('render-queue')
export class CardProcessor extends WorkerHost {
  private readonly logger = new Logger(CardProcessor.name);

  constructor(private readonly cardService: CardService) {
    super();
  }

  async process(job: Job<RenderCardJobData>): Promise<{ url: string }> {
    this.logger.log(`Processing render-card job ${job.id} for user ${job.data.userId}`);

    const buffer = await this.cardService.generateCard(job.data);
    // TODO: upload to storage and return public URL
    const url = `/tmp/card-${job.data.userId}.png`;

    this.logger.log(`Completed render-card job ${job.id}`);
    return { url };
  }
}
