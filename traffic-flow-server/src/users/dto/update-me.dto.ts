import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const MAP_STYLES = ['Vector Terrain', 'Satellite', 'Standard'] as const;
export type MapStyle = (typeof MAP_STYLES)[number];

export class UpdateMeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Name cannot be empty.' })
  @MaxLength(100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  name?: string;

  @IsOptional()
  @IsIn(MAP_STYLES, {
    message: 'mapStyle must be Vector Terrain, Satellite, or Standard.',
  })
  mapStyle?: MapStyle;

  @IsOptional()
  @IsBoolean()
  pushNotifs?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(60)
  delayThresh?: number;
}
