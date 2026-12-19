import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { SupportStateType } from '../state.js';
import { handleOrderStatus } from './handleOrderStatus.js';

describe('handleOrderStatus', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  const originalServiceUrl = process.env.HUMAN_ESCALATION_SERVICE_URL;

  beforeEach(() => {
    fetchMock.mockReset();
    process.env.HUMAN_ESCALATION_SERVICE_URL = 'http://api.test';
  });

  afterEach(() => {
    if (originalServiceUrl === undefined) {
      delete process.env.HUMAN_ESCALATION_SERVICE_URL;
    } else {
      process.env.HUMAN_ESCALATION_SERVICE_URL = originalServiceUrl;
    }
  });

  const runNode = (customerQuestion: string, email?: string) =>
    handleOrderStatus({ customerQuestion } as SupportStateType, {
      configurable: email ? { email } : {},
    });

  it('fetches the order using its number and configured customer email', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ orderNumber: '000055', status: 'PROCESSING' }),
        { status: 200 },
      ),
    );

    const result = await runNode(
      'Where is order number 000055?',
      'customer@example.com',
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestUrl = fetchMock.mock.calls[0][0];
    if (!(requestUrl instanceof URL)) {
      throw new Error('Expected the order lookup request URL to be a URL.');
    }
    expect(requestUrl.pathname).toBe('/orders/lookup');
    expect(requestUrl.search).toBe('');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        orderNumber: '000055',
        email: 'customer@example.com',
      }),
    });
    expect(result).toMatchObject({
      update: {
        toolResult: {
          success: true,
          data: { orderNumber: '000055', status: 'PROCESSING' },
          error: null,
        },
      },
    });
  });

  it('returns a failed tool result without making a request when the order number is missing', async () => {
    const result = await runNode('Where is my order?', 'customer@example.com');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      update: {
        toolResult: {
          success: false,
          data: null,
          error: 'Please provide your order number.',
        },
      },
    });
  });

  it('returns a failed tool result when the customer email is missing', async () => {
    const result = await runNode('Where is order 000055?');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      update: {
        toolResult: {
          success: false,
          data: null,
          error:
            'We need the email address associated with the order to look it up.',
        },
      },
    });
  });

  it('returns a not-found result when no matching order exists', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));

    const result = await runNode(
      'Where is order 000055?',
      'customer@example.com',
    );

    expect(result).toMatchObject({
      update: {
        toolResult: {
          success: false,
          data: null,
          error: 'No order matching that order number and email was found.',
        },
      },
    });
  });

  it('returns an explicit failure for an unsuccessful API response', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));

    const result = await runNode(
      'Where is order 000055?',
      'customer@example.com',
    );

    expect(result).toMatchObject({
      update: {
        toolResult: {
          success: false,
          data: null,
          error: 'The order service could not complete the lookup.',
        },
      },
    });
  });

  it('returns an explicit failure when the order service is unavailable', async () => {
    fetchMock.mockRejectedValue(new Error('connection refused'));

    const result = await runNode(
      'Where is order 000055?',
      'customer@example.com',
    );

    expect(result).toMatchObject({
      update: {
        toolResult: {
          success: false,
          data: null,
          error: 'The order service is temporarily unavailable.',
        },
      },
    });
  });
});
