import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';

export class CreateMajorDto {
  @IsString()
  @IsNotEmpty()
  @Length(2, 20)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'Mã ngành chỉ chứa chữ cái, chữ số, dấu gạch ngang' })
  code!: string;

  @IsString()
  @IsNotEmpty()
  facultyCode!: string;

  @IsString()
  @IsNotEmpty()
  @Length(2, 200)
  name!: string;
}

export class UpdateMajorDto {
  @IsString()
  @IsNotEmpty()
  @Length(2, 200)
  name!: string;
}
