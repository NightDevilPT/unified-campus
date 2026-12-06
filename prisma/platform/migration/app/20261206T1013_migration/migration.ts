#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/b6e9d014c51e14f81fd90b00501a266a5deb319383775935639a6ac86fb86e3e/contract';
import endContract from '../../snapshots/b6e9d014c51e14f81fd90b00501a266a5deb319383775935639a6ac86fb86e3e/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ea548f90fe873f0eef6b08b295df925315f9661c2fedcce0a05ed2d77e00755d/contract';
import startContract from '../../snapshots/ea548f90fe873f0eef6b08b295df925315f9661c2fedcce0a05ed2d77e00755d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'audit_logs',
        column: 'message',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
