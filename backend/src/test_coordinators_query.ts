import path from 'node:path';

import dotenv from 'dotenv';
import mongoose from 'mongoose';

import { AuthUserSchema } from './auth/schemas/auth-user.schema';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config();

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }
  await mongoose.connect(uri);

  const UserModel = mongoose.model('AuthUser', AuthUserSchema);

  const allUsers = await UserModel.find()
    .select({ _id: 1, name: 1, role: 1, institutionalCode: 1 })
    .lean();
  console.log('All users in DB:', allUsers);

  const coordinators = await UserModel.find({ role: 'KSTN_PROGRAM_COORDINATOR' }).lean();
  console.log('Coordinators with role KSTN_PROGRAM_COORDINATOR:', coordinators);

  await mongoose.disconnect();
}

main().catch(console.error);
