import { IsString, MinLength, IsOptional } from 'class-validator'

export class CreateOrgDto {
  @IsString()
  @MinLength(2)
  name: string

  @IsString()
  @IsOptional()
  description?: string
}