import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { AnonymousAuthResponse } from '@link-reminder/shared';
import { PrismaService } from '../prisma/prisma.service';
import type { AnonymousAuthDto } from './auth.dto';
import type { TokenPayload } from './auth.types';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async issueAnonymous(dto: AnonymousAuthDto): Promise<AnonymousAuthResponse> {
    const existing = await this.prisma.device.findUnique({ where: { deviceId: dto.deviceId } });
    const device = existing
      ? await this.prisma.device.update({
          where: { id: existing.id },
          data: {
            platform: dto.platform,
            appVersion: dto.appVersion ?? null,
            lastActiveAt: new Date(),
          },
        })
      : await this.prisma.$transaction(async (transaction) => {
          const user = await transaction.user.create({ data: { accountType: 'ANONYMOUS' } });
          return transaction.device.create({
            data: {
              userId: user.id,
              deviceId: dto.deviceId,
              platform: dto.platform,
              appVersion: dto.appVersion ?? null,
            },
          });
        });

    return this.signIdentity(device.userId, device.deviceId);
  }

  async refresh(refreshToken: string): Promise<AnonymousAuthResponse> {
    let payload: TokenPayload;
    try {
      payload = await this.jwt.verifyAsync<TokenPayload>(refreshToken, {
        secret: this.refreshSecret(),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const device = await this.prisma.device.findFirst({
      where: { deviceId: payload.deviceId, userId: payload.userId, user: { deletedAt: null } },
    });
    if (!device) throw new UnauthorizedException('Unknown device');

    return this.signIdentity(device.userId, device.deviceId);
  }

  async verifyAccessToken(token: string): Promise<TokenPayload> {
    try {
      const payload = await this.jwt.verifyAsync<TokenPayload>(token, { secret: this.accessSecret() });
      if (payload.type !== 'access') throw new Error('Wrong token type');
      return payload;
    } catch {
      throw new UnauthorizedException('Invalid access token');
    }
  }

  private async signIdentity(userId: string, deviceId: string): Promise<AnonymousAuthResponse> {
    const base = { userId, deviceId };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync({ ...base, type: 'access' } satisfies TokenPayload, {
        secret: this.accessSecret(),
        expiresIn: '1h',
      }),
      this.jwt.signAsync({ ...base, type: 'refresh' } satisfies TokenPayload, {
        secret: this.refreshSecret(),
        expiresIn: '30d',
      }),
    ]);
    return { ...base, accessToken, refreshToken };
  }

  private accessSecret(): string {
    return this.config.get<string>('JWT_SECRET') ?? 'development-only-access-secret-32chars';
  }

  private refreshSecret(): string {
    return this.config.get<string>('JWT_REFRESH_SECRET') ?? 'development-only-refresh-secret-32chars';
  }
}
