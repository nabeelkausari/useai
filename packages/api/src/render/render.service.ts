import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { RENDER_QUEUE } from '../queue/queue.constants';

@Injectable()
export class RenderService {
  constructor(@InjectQueue(RENDER_QUEUE) private readonly renderQueue: Queue) {}

  async enqueueRender(userId: string, options: { type?: string; theme?: string }) {
    const job = await this.renderQueue.add('render-card', {
      userId,
      type: options.type || 'stats',
      theme: options.theme || 'dark',
    });

    return { job_id: job.id, status: 'queued' };
  }
}
