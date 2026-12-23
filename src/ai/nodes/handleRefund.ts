import { Command, GraphNode, interrupt } from '@langchain/langgraph';
import { SupportStateType } from '../state.js';
import { Runtime } from 'langchain';
import { Order } from '../../generated/prisma/client.js';

// type OrderResponse = Pick<
//   Order,
//   'orderNumber' | 'status' | 'customerId' | 'createdAt' | 'updatedAt'
// > | null;

type OrderStatus =
  'CONFIRMED' | 'PENDING' | 'COMPLETED' | 'CANCELLED' | 'FAILED' | 'PROCESSING';

export interface OrderResponse {
  orderNumber: string;
  status: OrderStatus;
  customer: {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
    emailVerifiedAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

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

type ExtractedReference = {
  type: 'customer_id' | 'order_id' | 'number';
  value: string;
};

export const extractReference = (input: string): ExtractedReference | null => {
  const pattern =
    /\bcustomer[\s_-]*id\b[:\s#-]*([a-zA-Z0-9_-]+)|\border[\s_-]*id\b[:\s#-]*([a-zA-Z0-9_-]+)|\b(\d+)\b/i;

  const match = input.match(pattern);

  if (!match) return null;

  if (match[1]) {
    return { type: 'customer_id', value: match[1] };
  }

  if (match[2]) {
    return { type: 'order_id', value: match[2] };
  }

  return { type: 'number', value: match[3] };
};

export const handleRefund: GraphNode<SupportStateType> = async (
  state,
  config: Runtime<any>,
) => {
  // 1. Identify the refund request
  const question = state.customerQuestion;
  const customer_mail = config.configurable?.email;
  const configs = config.configurable;
  console.log('configuration:', JSON.stringify(configs, null, 2));
  const JWT_token = config.configurable?.token;

  const refundEligibilityPeriodInDays = 2;

  // 2. Collect the necessary information
  // - Customer ID or verified account identity.
  // - Order/transaction ID.
  // - Product or service purchased.
  // - Payment reference.
  // - Requested refund amount (if partial).
  const customer_detail = extractReference(question);
  // console.log(`extract data :${JSON.stringify(customer_detail)}`);

  if (!customer_detail) {
    interrupt({
      reason:
        'We need the order number to look up the order. e.g Order number IS 654646',
      missingInformation: ['order number'],
    });
  }

  try {
    // 3. Verify the customer and transaction
    // Ask your backend to verify:
    // - Does the customer exist?
    // - Does the transaction exist?
    // - Does the transaction belong to this customer?
    // - Was the payment successful?
    // - Is the transaction already refunded?
    // - Is there an existing refund request?

    const url = new URL(
      '/orders/lookup',
      process.env.HUMAN_ESCALATION_SERVICE_URL ?? 'http://localhost:8000',
    );

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        // Authorization: `Bearer `,
      },
      body: JSON.stringify({ orderNumber: customer_detail?.value }),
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

    const result: OrderResponse | null = await response.json();
    // console.log(`result :${JSON.stringify(result)}`);

    // if (!result) {
    //   failedLookup('The requested order could not be found.');
    // }
    //   4. Check the transaction status
    // Determine whether the transaction is eligible for a refund.
    // Possible statuses:
    // - SUCCESSFUL: Payment completed.
    // - PENDING: Payment has not been confirmed.
    // - FAILED: Payment failed.
    // - REVERSED: Payment was already reversed.
    // - REFUNDED: Already refunded.

    if (result?.customer.email !== customer_mail) {
      failedLookup(
        'This Customer is not Eligible to request for this Refund. Customer can only request for their orders ',
      );
    }
    if (result?.status !== 'CONFIRMED') {
      failedLookup(
        'The order payment has not been confirmed. A refund cannot be processed.',
      );
    }

    //   5. Check the refund policy
    // Retrieve the applicable refund policy and check:
    // - Is the purchased product or service refundable?
    // - Is there a refund window?
    // - Has the refund deadline passed?
    // - Are there non-refundable fees?
    // - Does the reason qualify for a refund?
    // - Are there special conditions for this product or service?

    if (result?.createdAt) {
      const elapsedDays = Math.floor(
        (Date.now() - new Date(result.createdAt).getTime()) /
          (1000 * 60 * 60 * 24),
      );

      if (elapsedDays > refundEligibilityPeriodInDays) {
        failedLookup(
          'The refund eligibility period has expired. This order is no longer eligible for a refund.',
        );
      }
    }
    //   6. Determine refund eligibility
    // Combine the results of the previous checks.
    // Possible outcomes:
    // - Eligible: Continue to approval.
    // - Ineligible: Explain the reason to the customer.
    // - Requires review: Escalate to a human agent.
    // - Insufficient information: Ask the customer for more information.

    //   7. Confirm the refund with the customer
    // Before executing the refund, communicate:
    // - The approved refund amount.
    // - The transaction being refunded.
    // - The refund destination.
    // - Any applicable processing expectations.
    // Obtain explicit confirmation if your business process requires customer confirmation.

    return new Command({
      update: {
        toolResult: {
          success: true,
          data: `Your refund request has been successfully escalated to our human customer support team. Your order reference is ${result?.orderNumber}. Our team will review your request and follow up with you.`,
          error: null,
        },
      },

      goto: 'generateSupportResponse',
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
