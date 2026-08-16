import { ArrayUnique, IsArray, IsString } from 'class-validator';

export class DelegateCoordinatorsDto {
  @IsArray()
  @IsString({ each: true })
  @ArrayUnique()
  coordinatorIds!: string[];
}
