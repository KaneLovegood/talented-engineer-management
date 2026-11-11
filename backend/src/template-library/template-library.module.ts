import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { MajorEntity, MajorSchema } from '../programs/schemas/major.schema';
import { TemplateLibraryEntity, TemplateLibrarySchema } from './schemas/template-library.schema';
import { TemplateLibraryController } from './template-library.controller';
import { TemplateLibraryService } from './template-library.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: TemplateLibraryEntity.name, schema: TemplateLibrarySchema },
      { name: MajorEntity.name, schema: MajorSchema },
    ]),
  ],
  controllers: [TemplateLibraryController],
  providers: [TemplateLibraryService],
  exports: [TemplateLibraryService],
})
export class TemplateLibraryModule {}
