/**
 * O Cérebro usa o mesmo banco que o servidor já abriu. O server.ts chama `ligarBanco` uma vez
 * ao iniciar; sem Firebase configurado, fica desligado e nada é lido nem gravado.
 */
import type { Firestore } from 'firebase-admin/firestore';

export let firestore: Firestore | null = null;
export let isFirebaseAdminActive = false;

export function ligarBanco(db: Firestore | null): void {
  firestore = db;
  isFirebaseAdminActive = Boolean(db);
}
