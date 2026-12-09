import { IsEmail, IsIn, IsInt, IsNumber, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import type { TikTokLiveOrderRow } from '../database/database.types';

export const SHIPPING_RATES = {
  PENDING: 0, CABA: 5500, GBA1: 7500, GBA2: 9500,
  CA_BRANCH: 8500, CA_HOME: 11000, ANDREANI_BRANCH: 9000,
  ANDREANI_HOME: 12000, PICKUP: 0,
} as const;

export class LiveOrderDto {
  @IsString() @MinLength(1) @MaxLength(150)
  customer_name!: string;
  @IsString() @MaxLength(40)
  phone!: string;
  @ValidateIf((_object, value) => value !== undefined) @IsString() @MaxLength(40)
  customer_document?: string;
  @ValidateIf((_object, value) => value !== undefined && value !== '') @IsEmail() @MaxLength(254)
  customer_email?: string;
  @IsIn(['PRENDA', 'PACK', 'MIXTO'])
  purchase_type!: TikTokLiveOrderRow['purchase_type'];
  @IsString() @MaxLength(2000)
  detail!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(999999999)
  subtotal!: number;
  @IsIn(Object.keys(SHIPPING_RATES))
  shipping_method!: TikTokLiveOrderRow['shipping_method'];
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(999999999)
  shipping_amount!: number;
  @IsString() @MaxLength(300)
  address!: string;
  @ValidateIf((_object, value) => value !== undefined) @IsString() @MaxLength(120)
  neighborhood?: string;
  @ValidateIf((_object, value) => value !== undefined) @IsString() @MaxLength(300)
  reference?: string;
  @IsString() @MaxLength(120)
  locality!: string;
  @IsString() @MaxLength(120)
  province!: string;
  @IsString() @MaxLength(20)
  postal_code!: string;
  @IsIn(['PENDING', 'PAID', 'CANCELLED'])
  payment_status!: TikTokLiveOrderRow['payment_status'];
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['PENDING', 'CANCELLED', 'DELIVERED'])
  shipping_status?: TikTokLiveOrderRow['shipping_status'];
}

export class UpdateLiveOrderDto extends LiveOrderDto {
  @IsInt() @Min(0) @Max(2147483646)
  revision!: number;
}
