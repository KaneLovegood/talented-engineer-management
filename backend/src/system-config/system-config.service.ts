import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { UpdateSystemConfigDto } from './dto/update-system-config.dto';
import { type SystemConfigDocument, SystemConfigEntity } from './schemas/system-config.schema';

@Injectable()
export class SystemConfigService {
  private readonly logger = new Logger(SystemConfigService.name);

  constructor(
    @InjectModel(SystemConfigEntity.name)
    private readonly configModel: Model<SystemConfigDocument>,
  ) {}

  /**
   * Retrieves the current system configuration.
   * If none exists in the database, automatically creates and returns the default config.
   */
  async getConfig(): Promise<SystemConfigDocument> {
    let config = await this.configModel.findOne().exec();
    if (!config) {
      this.logger.log('No system configuration found, initializing default configuration...');
      config = await this.configModel.create({});
    }
    return config;
  }

  /**
   * Updates the system configuration.
   * Creates the default document first if not already initialized.
   */
  async updateConfig(dto: UpdateSystemConfigDto): Promise<SystemConfigDocument> {
    let config = await this.configModel.findOne().exec();
    if (!config) {
      config = await this.configModel.create(dto);
      return config;
    }

    Object.assign(config, dto);
    await config.save();
    return config;
  }
}
