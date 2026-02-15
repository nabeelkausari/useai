import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(private readonly config: ConfigService) {}

  async upload(key: string, buffer: Buffer, contentType: string): Promise<string> {
    const bucket = this.config.get('S3_BUCKET');

    if (!bucket) {
      // Dev fallback: write to local /tmp
      const filePath = path.join('/tmp', 'useai-cards', key);
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, buffer);
      this.logger.log(`Dev mode: saved file to ${filePath}`);
      return filePath;
    }

    // TODO: implement S3/R2 upload
    this.logger.warn('S3 upload not yet implemented');
    return `https://${bucket}/${key}`;
  }
}
