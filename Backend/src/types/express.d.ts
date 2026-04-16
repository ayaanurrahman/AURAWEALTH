import { UserRole } from './index'; // Point to your types/index.ts

declare global {
  namespace Express {
    interface Request {
      // Use the EXACT shape from your index.ts
      user?: {
        userId: string;
        role: UserRole;
      };
    }
  }
}
export {};