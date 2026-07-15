import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsUUID, IsUrl, Max, Min } from 'class-validator';

export class CreateUserLinkDto {
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  url!: string;

  @IsUUID()
  clientRequestId!: string;

  @IsIn(['in_app', 'share_extension', 'system_action'])
  source!: 'in_app' | 'share_extension' | 'system_action';

  @IsDateString()
  sharedAt!: string;
}

export class ListUserLinksDto {
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 20;

  @IsOptional()
  @IsIn(['UNREAD', 'COMPLETED', 'ARCHIVED'])
  status?: 'UNREAD' | 'COMPLETED' | 'ARCHIVED';
}

export class UpdateUserLinkDto {
  @IsIn(['UNREAD', 'LATER', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED'])
  status!: 'UNREAD' | 'LATER' | 'IN_PROGRESS' | 'COMPLETED' | 'ARCHIVED';
}
