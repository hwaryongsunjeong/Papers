import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Put,
  HttpCode,
  Req,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { parse } from '@papers/server';
import {
  createCalendarSchema,
  updateCalendarSchema,
  createCalendarEventSchema,
  updateCalendarEventSchema,
  calendarEventsQuerySchema,
  calendarApplySchema,
  calendarEmailSchema,
  activitiesQuerySchema,
} from '@papers/schemas';
import { Calendars } from './service.js';
import { DocumentHome } from '../v2/home.js';
@Controller('v2')
export class CalendarController {
  constructor(
    private readonly calendars: Calendars,
    private readonly home: DocumentHome,
  ) {}
  @Get('activities') activities(@Req() r: Request, @Query() q: unknown) {
    return this.home.activities(r, parse(activitiesQuerySchema, q));
  }
  @Get('reports/summary') summary(@Req() r: Request) {
    return this.home.summary(r);
  }
  @Get('calendars') list(@Req() r: Request) {
    return this.calendars.list(r);
  }
  @Post('calendars') create(@Req() r: Request, @Body() b: unknown) {
    return this.calendars.create(r, parse(createCalendarSchema, b));
  }
  @Patch('calendars/:id') update(
    @Req() r: Request,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.calendars.change(
      r,
      parse(z.uuid(), id),
      parse(updateCalendarSchema, b),
    );
  }
  @Delete('calendars/:id') @HttpCode(204) remove(
    @Req() r: Request,
    @Param('id') id: string,
  ) {
    return this.calendars.change(r, parse(z.uuid(), id));
  }
  @Get('calendar-events') events(@Req() r: Request, @Query() q: unknown) {
    return this.calendars.events(r, parse(calendarEventsQuerySchema, q));
  }
  @Post('calendar-events') createEvent(@Req() r: Request, @Body() b: unknown) {
    return this.calendars.createEvent(r, parse(createCalendarEventSchema, b));
  }
  @Patch('calendar-events/:id') updateEvent(
    @Req() r: Request,
    @Param('id') id: string,
    @Query() q: unknown,
    @Body() b: unknown,
  ) {
    return this.calendars.changeEvent(
      r,
      parse(z.uuid(), id),
      parse(calendarApplySchema, q).apply,
      parse(updateCalendarEventSchema, b),
    );
  }
  @Delete('calendar-events/:id') @HttpCode(204) removeEvent(
    @Req() r: Request,
    @Param('id') id: string,
    @Query() q: unknown,
  ) {
    return this.calendars.changeEvent(
      r,
      parse(z.uuid(), id),
      parse(calendarApplySchema, q).apply,
    );
  }
  @Get('facilities') facilities(@Req() r: Request) {
    return this.calendars.facilities(r);
  }
  @Get('me/calendar-member-favorites') favorites(@Req() r: Request) {
    return this.calendars.favorites(r);
  }
  @Put('me/calendar-member-favorites/:email') @HttpCode(204) favorite(
    @Req() r: Request,
    @Param('email') email: string,
  ) {
    return this.calendars.favorites(r, parse(calendarEmailSchema, email));
  }
  @Delete('me/calendar-member-favorites/:email') @HttpCode(204) unfavorite(
    @Req() r: Request,
    @Param('email') email: string,
  ) {
    return this.calendars.favorites(r, parse(calendarEmailSchema, email), true);
  }
}
