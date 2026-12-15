import { Query } from 'pg';
import type { PoolClient, QueryArrayConfig, QueryResult } from 'pg';

/**
 * pg 的 Query 监听 row 且不传 callback 时不会累积 rows。
 * 保留完整命令统计，写语句的 RETURNING 也要执行到结束。
 */
export const streamRows = <Row extends unknown[]>(
  client: PoolClient,
  config: QueryArrayConfig,
  consume: (row: Row) => void,
): Promise<QueryResult<Row>> =>
  new Promise((resolve, reject) => {
    const query = new Query<Row>(config);
    let failure: Error | undefined;

    query.on('row', (row) => {
      if (!failure) {
        try {
          consume(row);
        } catch (error) {
          // 等连接读完再交回池，不能从事件回调抛到进程。
          failure = error instanceof Error ? error : new Error(String(error));
        }
      }
    });
    query.on('error', reject);
    query.on('end', (result) => {
      if (failure) {
        reject(failure);
      } else {
        resolve(result);
      }
    });

    client.query(query);
  });
