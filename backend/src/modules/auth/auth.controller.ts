import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpException,
  Injectable,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentActor, Public, RequireAccess, type Actor } from '../../common/access.guard';
import { Credentials, Refresh, Register, Session, User } from './auth.dto';
import { AuthService } from './auth.service';

@Injectable()
class LoginLimit extends ThrottlerGuard {
  protected async throwThrottlingException(): Promise<void> {
    throw new HttpException({ code: 'RATE_LIMITED', message: 'Vui lòng thử lại sau.' }, 429);
  }
}

@ApiTags('Tài khoản và phiên')
@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('auth/register')
  @UseGuards(LoginLimit)
  @ApiCreatedResponse({ type: User })
  @ApiResponse({ status: 400, description: 'VALIDATION_ERROR' })
  @ApiResponse({ status: 409, description: 'EMAIL_IN_USE' })
  @ApiResponse({ status: 429, description: 'RATE_LIMITED' })
  register(@Body() body: Register) {
    return this.auth.register(body);
  }

  @Public()
  @Post('auth/login')
  @UseGuards(LoginLimit)
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: Session })
  @ApiResponse({ status: 400, description: 'VALIDATION_ERROR' })
  @ApiResponse({ status: 401, description: 'INVALID_CREDENTIALS' })
  @ApiResponse({ status: 429, description: 'RATE_LIMITED' })
  login(@Body() body: Credentials) {
    return this.auth.login(body);
  }

  @Public()
  @Post('auth/refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: Session })
  @ApiResponse({ status: 400, description: 'VALIDATION_ERROR' })
  @ApiResponse({ status: 401, description: 'UNAUTHENTICATED' })
  refresh(@Body() body: Refresh) {
    return this.auth.refresh(body.refreshToken);
  }

  @RequireAccess()
  @Post('auth/logout')
  @HttpCode(204)
  @ApiNoContentResponse()
  logout(@CurrentActor() actor: Actor) {
    return this.auth.logout(actor.sessionId);
  }

  @RequireAccess()
  @Get('me')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: User })
  me(@CurrentActor() actor: Actor) {
    return actor.user;
  }
}
