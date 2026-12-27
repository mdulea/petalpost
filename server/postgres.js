import pg from 'pg';

export function connect(url) {
  const pool = new pg.Pool({
    connectionString: url?.replace(/([?&]sslmode=)(require|prefer|verify-ca)(?=&|$)/, '$1verify-full'),
  });

  pool.on('error', (error) => console.error('postgres pool error', error.code ?? 'unknown'));
  return {
    query: (sql, params) => pool.query(sql, params),
    async transaction(callback) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const result = await callback({ query: (sql, params) => client.query(sql, params) });
        await client.query('commit');
        return result;
      } catch (error) {
        await client.query('rollback').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
