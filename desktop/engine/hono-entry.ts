import worker from '../../src/index.tsx';
import { createAdminPasswordHash } from '../../src/middleware/auth.ts';

export default worker;
/** Utilitaire de provisioning pour le processus principal (aucun secret embarque). */
export async function provisionAdminHash(password: string): Promise<string> {
  if (typeof password !== 'string' || password.length < 12) {
    throw new Error('ADMIN_PASSWORD_TOO_SHORT');
  }
  return createAdminPasswordHash(password);
}