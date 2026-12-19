import { z } from 'zod';

const OrderStatusSchema = z.enum([
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
]);

const OrderFields = {
  customerId: z.number().int().positive(),
  orderNumber: z.string().trim().min(1).max(100),
  status: OrderStatusSchema,
  subtotal: z.number().finite().nonnegative(),
  tax: z.number().finite().nonnegative(),
  discount: z.number().finite().nonnegative(),
  totalAmount: z.number().finite().nonnegative(),
  currency: z.string().trim().length(3),
  description: z.string().nullable(),
  metadata: z.record(z.string(), z.json()),
};

export const CreateOrderSchema = z.object({
  customerId: OrderFields.customerId,
  orderNumber: OrderFields.orderNumber,
  status: OrderFields.status.optional(),
  subtotal: OrderFields.subtotal,
  tax: OrderFields.tax.optional(),
  discount: OrderFields.discount.optional(),
  totalAmount: OrderFields.totalAmount,
  currency: OrderFields.currency.optional(),
  description: OrderFields.description.optional(),
  metadata: OrderFields.metadata.optional(),
});

export type CreateOrderDto = z.infer<typeof CreateOrderSchema>;

export const UpdateOrderSchema = z
  .object({
    customerId: OrderFields.customerId.optional(),
    orderNumber: OrderFields.orderNumber.optional(),
    status: OrderFields.status.optional(),
    subtotal: OrderFields.subtotal.optional(),
    tax: OrderFields.tax.optional(),
    discount: OrderFields.discount.optional(),
    totalAmount: OrderFields.totalAmount.optional(),
    currency: OrderFields.currency.optional(),
    description: OrderFields.description.optional(),
    metadata: OrderFields.metadata.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one order field must be provided.',
  });

export type UpdateOrderDto = z.infer<typeof UpdateOrderSchema>;

export const OrderLookupSchema = z.object({
  orderNumber: OrderFields.orderNumber,
  // email: z.email(),
});

export type OrderLookupDto = z.infer<typeof OrderLookupSchema>;

export const OrderQuerySchema = z.object({
  customerId: z.coerce.number().int().positive().optional(),
  status: OrderStatusSchema.optional(),
});

export type OrderQueryDto = z.infer<typeof OrderQuerySchema>;
