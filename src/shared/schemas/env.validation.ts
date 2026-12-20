import z from 'zod';

const Env_schema = z.object({
  PORT: z.coerce.number(),
  GOOGLE_API_KEY: z.string(),

  APP_URL: z.url(),

  // AGENT: z.object({
  //   LANGSMITH_API_KEY: z.string(),
  //   LANGSMITH_TRACING: z.boolean(),
  //   LANGSMITH_ENDPOINT: z.string(),
  //   LANGSMITH_AGENT_ID: z.string(),
  //   LANGSMITH_AGENT_ENVIRONMENT: z.string(),
  // }),

  // HF_API_KEY: z.string(),
  PINECONE_API_KEY: z.string(),
  PINECONE_HOST: z.string(),
  DATABASE_URL: z.url(),
  // LANGGRAPH_API_URL: z.url(),
  HUMAN_ESCALATION_SERVICE_URL: z.url().optional(),

  RESEND: z.object({
    RESEND_API_KEY: z.string(),
    RESEND_FROM_EMAIL: z.string(),
  }),

  // OBSERVER: z.object({
  //   OBSERVE_APP_KEY: z.string(),
  //   OBSERVE_APP_SECRET: z.string(),
  // }),

  JWT: z.object({
    JWT_SECRET: z.string().min(8),
    JWT_TTL: z.string(),
    JWT_ISSUER: z.url(),
    JWT_AUDIENCE: z.string(),
  }),
});

export type IEnv_schema = z.infer<typeof Env_schema>;

export function Env_validation(config: Record<string, unknown>) {
  const validation = Env_schema.safeParse({
    PORT: config.PORT,
    GOOGLE_API_KEY: config.GOOGLE_API_KEY,
    APP_URL: config.APP_URL,
    JWT_SECRET: config.JWT_SECRET,
    // LANGSMITH_API_KEY: config.LANGSMITH_API_KEY,
    HF_API_KEY: config.HF_API_KEY,
    PINECONE_API_KEY: config.PINECONE_API_KEY,
    PINECONE_HOST: config.PINECONE_HOST,
    DATABASE_URL: config.DATABASE_URL,
    LANGGRAPH_API_URL: config.LANGGRAPH_API_URL,
    HUMAN_ESCALATION_SERVICE_URL: config.HUMAN_ESCALATION_SERVICE_URL,

    // AGENT: {
    //   LANGSMITH_API_KEY: config.LANGSMITH_API_KEY,
    //   LANGSMITH_TRACING: Boolean(config.LANGSMITH_TRACING),
    //   LANGSMITH_ENDPOINT: config.LANGSMITH_ENDPOINT,
    //   LANGSMITH_AGENT_ID: config.LANGSMITH_AGENT_ID,
    //   LANGSMITH_AGENT_ENVIRONMENT: config.LANGSMITH_AGENT_ENVIRONMENT,
    // },

    RESEND: {
      RESEND_API_KEY: config.RESEND_API_KEY,
      RESEND_FROM_EMAIL: config.RESEND_FROM_EMAIL,
    },

    // OBSERVER: {
    //   OBSERVE_APP_KEY: config.OBSERVE_APP_KEY,
    //   OBSERVE_APP_SECRET: config.OBSERVE_APP_SECRET,
    // },

    JWT: {
      JWT_SECRET: config.JWT_SECRET,
      JWT_TTL: config.JWT_TTL,
      JWT_ISSUER: config.JWT_ISSUER,
      JWT_AUDIENCE: config.JWT_AUDIENCE,
    },
  });
  if (!validation.success) {
    throw new Error(z.prettifyError(validation.error));
  }
  return validation.data;
}
