// Локальна копія бекенду: справжній Postgres (PGlite) з тим самим setup.sql, що піде в Supabase.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

export async function openDb() {
  const db = new PGlite();
  await db.exec('create role anon; create role authenticated; create role service_role;');
  const sql = await readFile(new URL('../supabase/setup.sql', import.meta.url), 'utf8');
  await db.exec(sql);
  await db.exec(sql); // повторний запуск має бути безпечним
  await db.exec('set role anon');
  return {
    raw: db,
    /** Те саме від імені серверної функції (service_role). */
    svc: (fn, args) => db.transaction(async tx => {
      await tx.exec('set local role service_role'); const n = Object.keys(args);
      return (await tx.query(`select public.${fn}(${n.map((x, i) => `${x} => $${i + 1}`).join(', ')}) as r`, Object.values(args))).rows[0]?.r ?? null;
    }),
    async rpc(fn, args) {
      if (!/^fy_[a-z_]+$/.test(fn)) throw new Error('unknown function');
      const names = Object.keys(args);
      if (names.some(n => !/^p_[a-z]+$/.test(n))) throw new Error('bad argument');
      const list = names.map((n, i) => `${n} => $${i + 1}`).join(', ');
      const r = await db.query(`select public.${fn}(${list}) as r`, Object.values(args));
      return r.rows[0]?.r ?? null;
    },
  };
}
