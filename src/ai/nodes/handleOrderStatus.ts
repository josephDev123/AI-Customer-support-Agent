import { Command, interrupt, type GraphNode } from '@langchain/langgraph';
import { z } from 'zod';
import { ConfigSchema, type SupportStateType } from '../state.js';
import { OrderStatus } from '../../generated/prisma/client.js';

const OrderLookupResultSchema = z.object({
  orderNumber: z.string(),
  status: z.enum([
    'PENDING',
    'CONFIRMED',
    'PROCESSING',
    'COMPLETED',
    'CANCELLED',
    'FAILED',
  ]),
});

const nonOrderWords = new Set([
  'arrived',
  'delivery',
  'shipped',
  'status',
  'tracking',
]);

type IApiResult = {
  orderNumber: string;
  status: OrderStatus;
} | null;

const extractOrderNumber = (question: string): string | null => {
  const namedMatch = question.match(
    /\border(?:\s+(?:number|no\.?))\s*(?:is|:|#)?\s*([A-Z0-9][A-Z0-9-]{0,99})\b/i,
  );
  const candidate =
    namedMatch?.[1] ??
    question.match(/\border\s+#?([A-Z0-9][A-Z0-9-]{0,99})\b/i)?.[1];

  if (!candidate || nonOrderWords.has(candidate.toLowerCase())) {
    return null;
  }
  if (!namedMatch && !/[\d-]/.test(candidate)) {
    return null;
  }
  return candidate;
};

const failedLookup = (error: string) =>
  new Command({
    update: {
      toolResult: {
        success: false,
        data: null,
        error,
      },
    },
  });

export const handleOrderStatus: GraphNode<SupportStateType> = async (
  state,
  runtime,
) => {
  const orderNumber = extractOrderNumber(state.customerQuestion);
  console.log('Extracted order number:', orderNumber);
  if (!orderNumber) {
    // return failedLookup('Please provide your order number.');
    interrupt({
      reason: 'We need the order number to look up the order status.',
      missingInformation: ['order number'],
    });
  }

  const configuredEmail: unknown = runtime.configurable?.email;
  const config = ConfigSchema.safeParse({
    email: configuredEmail,
  });
  if (!config.success) {
    return failedLookup(
      'We need the email address associated with the order to look it up.',
    );
  }

  try {
    const url = new URL(
      '/orders/lookup',
      process.env.HUMAN_ESCALATION_SERVICE_URL ?? 'http://localhost:8000',
    );

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ orderNumber }),
      // signal: AbortSignal.timeout(10000),
    });

    if (response.status === 404) {
      return failedLookup(
        'No order matching that order number and email was found.',
      );
    }
    if (!response.ok) {
      return failedLookup('The order service could not complete the lookup.');
    }

    const result: IApiResult = await response.json();
    console.log('Order lookup result:', result);
    if (!result) {
      return failedLookup('The order service returned an EMPTY response.');
    }

    return new Command({
      update: {
        toolResult: {
          success: true,
          data: result,
          error: null,
        },
      },
    });
  } catch (error) {
    console.error('Error during order lookup:', error);

    return failedLookup(
      error instanceof Error
        ? error.message
        : 'The order service is temporarily unavailable.',
    );
  }
};
