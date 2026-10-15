import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';

export class CreateFacultyDto {
  @IsString()
  @IsNotEmpty()
  @Length(2, 20)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'Mã khoa chỉ chứa chữ cái, chữ số, dấu gạch ngang' })
  code!: string;

  @IsString()
  @IsNotEmpty()
  @Length(2, 200)
  name!: string;
}

export class UpdateFacultyDto {
  @IsString()
  @IsNotEmpty()
  @Length(2, 200)
  name!: string;
}
