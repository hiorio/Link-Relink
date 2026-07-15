import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AnonymousAuthDto, RefreshAuthDto } from './auth.dto';
import { AuthService } from './auth.service';

@ApiTags('auth')
@Controller('v1/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('anonymous')
  issueAnonymous(@Body() dto: AnonymousAuthDto) {
    return this.auth.issueAnonymous(dto);
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshAuthDto) {
    return this.auth.refresh(dto.refreshToken);
  }
}
