import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  createUserRequestSchema,
  deleteUserRequestSchema,
  departmentsResponseSchema,
  usersQuerySchema,
  updateUserRequestSchema,
} from '@papers/schemas';
import { rows } from '@papers/server';
import { z } from 'zod';
import { request } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { UsersService } from './users.service.js';

@Controller('v2')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly auth: AuthService,
  ) {}
  @Get('departments')
  async departments() {
    return departmentsResponseSchema.parse({
      items: await rows(
        this.auth.repository.db,
        'SELECT dept_key AS `key`,name FROM department ORDER BY dept_key',
      ),
    });
  }
  @Get('users')
  list(@Req() req: Request, @Query() query: unknown) {
    return this.users.list(req, request(usersQuerySchema, query));
  }
  @Post('users')
  create(@Req() req: Request, @Body() body: unknown) {
    return this.users.create(req, request(createUserRequestSchema, body));
  }
  @Delete('users/:id')
  @HttpCode(204)
  remove(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.users.remove(
      req,
      request(z.uuid(), id),
      request(deleteUserRequestSchema, body),
    );
  }
  @Patch('users/:id')
  update(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.users.update(
      req,
      request(z.uuid(), id),
      request(updateUserRequestSchema, body),
    );
  }
  @Post('users/:id/password-reset')
  @HttpCode(200)
  reset(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    request(z.strictObject({}), body ?? {});
    return this.users.reset(req, request(z.uuid(), id));
  }
}
