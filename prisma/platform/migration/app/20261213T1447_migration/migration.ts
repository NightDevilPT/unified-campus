#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/277566d0bc146348495525516f10dbec66e42e910a1e9cc55847c848d9e6095b/contract';
import endContract from '../../snapshots/277566d0bc146348495525516f10dbec66e42e910a1e9cc55847c848d9e6095b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/b6e9d014c51e14f81fd90b00501a266a5deb319383775935639a6ac86fb86e3e/contract';
import startContract from '../../snapshots/b6e9d014c51e14f81fd90b00501a266a5deb319383775935639a6ac86fb86e3e/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'subscriptions',
        column: col('base_valid_until', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
