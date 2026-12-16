import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    // These four endpoints perform their own checks and allow temporary passwords.
    if (context.getClass() === AuthController) return true;
    const req = context.switchToHttp().getRequest<Request>();
    const principal = await this.auth.principal(req);
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method))
      this.auth.checkCsrf(req, principal.raw);
    return true;
  }
}
