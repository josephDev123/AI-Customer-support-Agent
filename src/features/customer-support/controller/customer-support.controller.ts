import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
} from '@nestjs/common';
import { CustomerSupportService } from '../service/customer-support.service.js';
import {
  type CreateHumanEscalationTicketDto,
  CreateHumanEscalationTicketSchema,
} from '../dto/customer-question.dto.js';

@Controller()
export class CustomerSupportController {
  constructor(
    private readonly customerSupportService: CustomerSupportService,
  ) {}

  @Get('health')
  health() {
    return { msg: 'health status ok', status: 'success' };
  }

  @Post('human-escalation-tickets')
  async createHumanEscalationTicket(
    @Body({ schema: CreateHumanEscalationTicketSchema })
    body: CreateHumanEscalationTicketDto,
  ) {
    // const parsed = CreateHumanEscalationTicketSchema.safeParse(body);
    // if (!parsed.success) {
    //   throw new BadRequestException(parsed.error.issues);
    // }

    return this.customerSupportService.createHumanEscalationTicket(body);
  }
}
