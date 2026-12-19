import { StateSchema } from '@langchain/langgraph';
import { z } from 'zod';

export const SupportIntents = [
  'faq',
  'order_status',
  'refund',
  'payment',
  'account',
  'complaint',
  'bug_report',
  'feature_request',
  'human_agent',
  'unknown',
] as const;

export const SupportNextSteps = ['clarify-question', 'emit-result'] as const;

export const SupportIntentSchema = z.enum(SupportIntents);
export const SupportNextStepSchema = z.enum(SupportNextSteps);

const ToolResultSchema = z.object({
  success: z.boolean(),
  data: z.unknown().nullable(),
  error: z.string().nullable(),
});

export const SupportState = new StateSchema({
  // messages: MessagesValue,
  customerQuestion: z.string().min(1),
  // customerMail: z.email().optional(),
  intent: SupportIntentSchema.default('unknown'),
  confidence: z.number().min(0).max(1).default(0),
  needsClarification: z.boolean().default(false),
  missingInformation: z.array(z.string()),
  toolResult: ToolResultSchema.default({
    success: false,
    data: null,
    error: null,
  }),

  response: z.string().default(''),
});

export type SupportStateType = typeof SupportState.State;
export type SupportUpdateType = typeof SupportState.Update;
export type SupportIntent = z.infer<typeof SupportIntentSchema>;
export type SupportNextStep = z.infer<typeof SupportNextStepSchema>;
// export type SupportCustomerInfo = z.infer<typeof CustomerInfo>;

export const ConfigSchema = z.object({
  email: z.email(),
});

export type IConfigSchema = z.infer<typeof ConfigSchema>;

export const RuntimeSchema = z.object({
  thread_id: z.uuid(),
});

export type IRuntimeSchema = z.infer<typeof RuntimeSchema>;

// josephuzuegbu55@gmail.com
// The product i bought is not working

// ('the product i bought is not working');

// ('the laptop model is Hp, it was purchased on 10-09-2026 and the issue with the laptop is, it is not booting. the order number is 0000055');

// "http": {
//     "cors": {
//       "allow_origins": [
//         "https://customer-support-agent.josephdev.com.ng",
//         "http://localhost:5173"
//       ],
//       "allow_methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
//       "allow_headers": [
//         "Authorization",
//         "Content-Type",
//         "X-Api-Key",
//         "Last-Event-ID"
//       ],
//       "allow_credentials": false,
//       "expose_headers": ["Content-Location", "X-Pagination-Total"],
//       "max_age": 600
//     }
//   }
