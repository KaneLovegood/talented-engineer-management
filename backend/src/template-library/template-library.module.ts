import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
import { TemplateLibraryEntity, TemplateLibrarySchema } from './schemas/template-library.schema';
import { TemplateLibraryController } from './template-library.controller';
import { TemplateLibraryService } from './template-library.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: TemplateLibraryEntity.name, schema: TemplateLibrarySchema },
      { name: FacultyEntity.name, schema: FacultySchema },
    ]),
  ],
  controllers: [TemplateLibraryController],
  providers: [TemplateLibraryService],
  exports: [TemplateLibraryService],
})
export class TemplateLibraryModule {}
