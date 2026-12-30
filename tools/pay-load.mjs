// Та сама серверна функція, що працює в Supabase, для тестів і локального сайту (Node не читає .ts напряму).
import { readFile } from 'node:fs/promises';
const src = await readFile(new URL('../supabase/functions/pay/index.ts', import.meta.url));
export const { makePay } = await import('data:text/javascript;base64,' + src.toString('base64'));
