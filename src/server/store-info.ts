import 'server-only';
import { prisma } from './db';
import { normalizeStoreInfo, type StoreInfo } from '@/lib/support';
import { STORE, POLICY } from '@/config/store';

const KEY = 'store';

/** Admin settings, falling back to the environment values used before this screen existed. */
export async function getStoreInfo(): Promise<StoreInfo> {
  const row = await prisma.siteSetting.findUnique({ where: { key: KEY } }).catch(() => null);
  const info = normalizeStoreInfo(row?.value);
  return {
    ...info,
    registeredAddress: info.registeredAddress || (STORE.address.startsWith('Krishana Art Palace') ? '' : STORE.address),
    gstin: info.gstin || STORE.gstin,
  };
}

export async function saveStoreInfo(info: StoreInfo): Promise<void> {
  await prisma.siteSetting.upsert({ where: { key: KEY }, update: { value: info }, create: { key: KEY, value: info } });
}

/** One-line summaries for the trust area: only real, decided terms (or the env override) are ever shown. */
export function policyLines(info: StoreInfo) {
  const warranty = POLICY.warranty || (info.warrantyMonths ? `${info.warrantyMonths % 12 === 0 ? `${info.warrantyMonths / 12}-year` : `${info.warrantyMonths}-month`} warranty` : '');
  const returns = POLICY.returns || (info.returnWindowDays ? `Report transit damage within ${info.returnWindowDays} days` : '');
  return { warranty, returns };
}
