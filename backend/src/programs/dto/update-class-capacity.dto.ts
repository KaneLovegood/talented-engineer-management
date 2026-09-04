import { IsInt, Min } from 'class-validator';

export class UpdateClassCapacityDto {
  @IsInt()
  @Min(1)
  studentsPerClass!: number;
}
