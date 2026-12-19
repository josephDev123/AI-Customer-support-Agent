import { type User } from '../../generated/prisma/client.js';

export type IUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export const toUser = (input: User): IUser => {
  return {
    id: String(input.id),
    email: input.email,
    firstName: input.firstName,
    lastName: input.lastName,
    emailVerifiedAt: input.emailVerifiedAt,
    createdAt: input.createdAt,
    updatedAt: input.updatedAt,
  };
};
