import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  HttpException,
} from '@nestjs/common';
import {
  changePasswordRequestSchema,
  loginRequestSchema,
} from '@papers/schemas';
import { z } from 'zod';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';

export function request<T>(
  schema: z.ZodType<T>,
  input: unknown,
  password = false,
): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  const policy =
    password &&
    parsed.error.issues.some((issue) => issue.path[0] === 'new_password');
  throw new HttpException(
    {
      code: policy ? 'PASSWORD_POLICY' : 'INVALID_INPUT',
      message: policy
        ? '비밀번호는 8자 이상이며 영문·숫자·특수문자를 모두 포함해야 해요.'
        : '입력값을 확인해 주세요.',
      field_errors: parsed.error.flatten().fieldErrors,
    },
    400,
  );
}
@Controller('v2/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('login')
  @HttpCode(200)
  login(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: unknown,
  ) {
    return this.auth.login(req, res, request(loginRequestSchema, body));
  }
  @Get('me') me(@Req() req: Request) {
    return this.auth.me(req);
  }
  @Post('password')
  @HttpCode(204)
  async password(@Req() req: Request, @Body() body: unknown) {
    await this.auth.changePassword(
      req,
      request(changePasswordRequestSchema, body, true),
    );
  }
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req, res);
  }
}
