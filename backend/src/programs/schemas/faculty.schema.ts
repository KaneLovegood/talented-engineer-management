import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ _id: false })
export class EmbeddedMajor {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true, uppercase: true, type: String })
  code!: string;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: true, required: true, type: Boolean })
  isActive!: boolean;
}

export const EmbeddedMajorSchema = SchemaFactory.createForClass(EmbeddedMajor);

export interface MajorRecord {
  _id: string;
  code: string;
  facultyCode: string;
  isActive: boolean;
  name: string;
}

export function flattenFacultyMajors(
  faculties: Array<{ code: string; majors?: EmbeddedMajor[] | null }> | null | undefined,
): MajorRecord[] {
  if (!Array.isArray(faculties)) {
    return [];
  }
  const result: MajorRecord[] = [];
  for (const faculty of faculties) {
    for (const major of faculty.majors ?? []) {
      result.push({
        _id: String(major._id),
        code: major.code,
        facultyCode: faculty.code,
        isActive: major.isActive !== false,
        name: major.name,
      });
    }
  }
  return result;
}

@Schema({ collection: 'organizational_units', timestamps: true, versionKey: false })
export class FacultyEntity {
  @Prop({ required: true, trim: true, uppercase: true, unique: true })
  code!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: true, required: true })
  isActive!: boolean;

  /** Embedded academic majors belonging to this faculty (replaces separate `majors` collection). */
  @Prop({ default: [], type: [EmbeddedMajorSchema] })
  majors!: EmbeddedMajor[];
}

export type FacultyDocument = HydratedDocument<FacultyEntity>;
export const FacultySchema = SchemaFactory.createForClass(FacultyEntity);
FacultySchema.index(
  { 'majors.code': 1 },
  {
    partialFilterExpression: { 'majors.code': { $type: 'string' } },
    unique: true,
  },
);
FacultySchema.index({ 'majors._id': 1 }, { sparse: true });
