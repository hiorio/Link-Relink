import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class AnonymousAuthDto {
  @IsUUID()
  deviceId!: string;

  @IsIn(['ios', 'android', 'web'])
  platform!: 'ios' | 'android' | 'web';

  @IsOptional()
  @IsString()
  @MaxLength(30)
  appVersion?: string;
}

export class RefreshAuthDto {
  @IsString()
  @MinLength(20)
  refreshToken!: string;
}
