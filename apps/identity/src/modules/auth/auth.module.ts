import { AccountRetirement } from './retirement.js';
import { ProfileController } from './profile.controller.js';
import { NotificationPreferencesController } from './preferences.controller.js';
import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthRepository } from './auth.repository.js';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './auth.guard.js';
import { UsersController } from './users.controller.js';
import { InternalDevUsers } from './internal-dev.js';
import { UsersService } from './users.service.js';
@Module({
  controllers: [
    ProfileController,
    AuthController,
    UsersController,
    NotificationPreferencesController,
  ],
  providers: [
    AccountRetirement,
    AuthService,
    AuthRepository,
    UsersService,
    InternalDevUsers,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
