import { createClient, type Client, type InStatement, type InValue, type ResultSet } from '@libsql/client';

export type Value = InValue;
export type Statement = { sql: string; args?: Value[] };

/** A small async wrapper over Turso's client: the same calls work for Turso, a local file and :memory:. */
export type Db = {
  get<T>(sql: string, ...args: Value[]): Promise<T | undefined>;
  all<T>(sql: string, ...args: Value[]): Promise<T[]>;
  run(sql: string, ...args: Value[]): Promise<{ changes: number }>;
  /** Runs statements in order as one all-or-nothing write. */
  batch(statements: Statement[]): Promise<void>;
  /** Runs a script of statements separated by semicolons (no arguments). */
  exec(sql: string): Promise<void>;
  /** True for a database on this computer (file or memory), false for Turso. */
  local: boolean;
  close(): void;
};

function rowsOf<T>(rs: ResultSet): T[] {
  return rs.rows.map((row) => Object.fromEntries(rs.columns.map((c, i) => [c, row[i]])) as T);
}

export function wrap(client: Client, local: boolean): Db {
  const stmt = (sql: string, args: Value[]): InStatement => ({ sql, args });
  return {
    local,
    async get<T>(sql: string, ...args: Value[]) {
      return rowsOf<T>(await client.execute(stmt(sql, args)))[0];
    },
    async all<T>(sql: string, ...args: Value[]) {
      return rowsOf<T>(await client.execute(stmt(sql, args)));
    },
    async run(sql: string, ...args: Value[]) {
      return { changes: (await client.execute(stmt(sql, args))).rowsAffected };
    },
    async batch(statements: Statement[]) {
      if (statements.length) await client.batch(statements.map((s) => stmt(s.sql, s.args ?? [])), 'write');
    },
    async exec(sql: string) {
      await client.executeMultiple(sql);
    },
    close: () => client.close(),
  };
}

export function connect(url: string, authToken?: string): Db {
  const local = url === ':memory:' || url.startsWith('file:');
  return wrap(createClient({ url, authToken, intMode: 'number' }), local);
}
