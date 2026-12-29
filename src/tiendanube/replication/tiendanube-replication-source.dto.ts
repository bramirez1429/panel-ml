import {
  ArrayMinSize,
  ArrayMaxSize,
  IsBoolean,
  MaxLength,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Transform, Type, type TransformFnParams } from 'class-transformer';

export enum TiendanubePriceMode {
  KEEP_SOURCE = 'KEEP_SOURCE',
  OVERRIDE = 'OVERRIDE',
}

export enum TiendanubeTagMode {
  KEEP_SOURCE = 'KEEP_SOURCE',
  OVERRIDE = 'OVERRIDE',
}

export class TiendanubeReplicationOptionsDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }: TransformFnParams) => trimString(value))
  title?: string;

  @IsEnum(TiendanubePriceMode)
  priceMode!: TiendanubePriceMode;

  @ValidateIf(
    (o: TiendanubeReplicationOptionsDto) =>
      o.priceMode === TiendanubePriceMode.OVERRIDE,
  )
  @IsNumber()
  @Min(0.000001)
  price?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.000001)
  promotionalPrice?: number;

  @IsInt()
  @Min(1)
  categoryId!: number;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @IsInt({ each: true })
  @Min(1, { each: true })
  categoryIds?: number[];

  @IsOptional()
  @IsString()
  @MaxLength(70)
  seoTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  seoDescription?: string;

  @IsOptional()
  @IsBoolean()
  copyImages?: boolean;

  @IsOptional()
  @IsBoolean()
  copyDescription?: boolean;

  @IsOptional()
  @IsBoolean()
  copySku?: boolean;

  @IsOptional()
  @IsBoolean()
  copyStock?: boolean;

  @IsOptional()
  @IsBoolean()
  publish?: boolean;

  @IsEnum(TiendanubeTagMode)
  tagMode!: TiendanubeTagMode;

  @ValidateIf(
    (o: TiendanubeReplicationOptionsDto) =>
      o.tagMode === TiendanubeTagMode.OVERRIDE,
  )
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @Transform(({ value }: TransformFnParams) => trimTags(value as unknown))
  tags?: string[];
}

function trimTags(value: unknown): unknown {
  return Array.isArray(value)
    ? value.map((tag: unknown) => (typeof tag === 'string' ? tag.trim() : tag))
    : value;
}

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export const TIENDANUBE_SOURCE_KEY_PATTERN =
  /^(?:item:MLA\d+|family:[1-9]\d*)$/u;

export class TiendanubeReplicationSourceDto {
  @IsString()
  @IsNotEmpty()
  @Matches(TIENDANUBE_SOURCE_KEY_PATTERN)
  sourceKey!: string;

  @ValidateNested()
  @Type(() => TiendanubeReplicationOptionsDto)
  options!: TiendanubeReplicationOptionsDto;
}

export function isTiendanubeSourceKey(value: string): boolean {
  return TIENDANUBE_SOURCE_KEY_PATTERN.test(value);
}
