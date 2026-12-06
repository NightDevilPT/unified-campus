#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/ea548f90fe873f0eef6b08b295df925315f9661c2fedcce0a05ed2d77e00755d/contract';
import endContract from '../../snapshots/ea548f90fe873f0eef6b08b295df925315f9661c2fedcce0a05ed2d77e00755d/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'audit_logs',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('actor_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('after', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('before', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('entity', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('entity_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'BIGSERIAL', { notNull: true, codecRef: { codecId: 'pg/int8number@1' } }),
          col('ip', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('module', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('occurred_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('result', 'text', {
            notNull: true,
            default: lit('success'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('tenant_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('user_agent', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'audit_logs_result_check_3790bf2f',
            sql`"result" IN ('success', 'failed')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'auth_tokens',
        columns: [
          col('access_expires_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('access_token_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('ip', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('last_used_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('refresh_expires_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('refresh_token_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('revoked_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_agent', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'idempotency_keys',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expires_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('method', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('path', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('request_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('response_body', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('response_status', 'int2', { codecRef: { codecId: 'pg/int2@1' } }),
          col('scope', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('processing'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'idempotency_keys_status_check_96209a7b',
            sql`"status" IN ('processing', 'completed')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'module_actions',
        columns: [
          col('action_code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('is_active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('module_code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sort_order', 'int2', { notNull: true, codecRef: { codecId: 'pg/int2@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['module_code', 'action_code'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'modules',
        columns: [
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('is_active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('module_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sort_order', 'int2', { notNull: true, codecRef: { codecId: 'pg/int2@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['code']),
          checkExpression(
            'modules_module_type_check_95643889',
            sql`"module_type" IN ('core', 'optional')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'payment_entries',
        columns: [
          col('amount', 'numeric(12,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('currency', 'character(3)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('method', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('paid_on', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('period_from', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('period_to', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('proof_file_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('provider', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('provider_ref', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('raw_payload', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('recorded_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('recorded_by', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('reference_no', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('source', 'text', {
            notNull: true,
            default: lit('manual'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('pending'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('subscription_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('tenant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('verified_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('verified_by', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('void_reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('voided_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('voided_by', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'payment_entries_method_check_59ed21bf',
            sql`"method" IN ('cash', 'bank_transfer', 'upi', 'cheque', 'other')`,
          ),
          checkExpression('payment_entries_period_valid_6e0998fa', sql`period_to > period_from`),
          checkExpression(
            'payment_entries_source_check_91bd2d91',
            sql`"source" IN ('manual', 'gateway')`,
          ),
          checkExpression(
            'payment_entries_status_check_918f9fa1',
            sql`"status" IN ('pending', 'verified', 'void')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'platform_users',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('failed_attempts', 'int2', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int2@1' },
          }),
          col('full_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('last_sign_in_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('locked_until', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('must_change_password', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('password_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('session_version', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('invited'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'platform_users_status_check_06b08a45',
            sql`"status" IN ('invited', 'active', 'disabled')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'stored_files',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('file_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mime_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('purpose', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('size_bytes', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8number@1' } }),
          col('storage_key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tenant_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('uploaded_by', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'subscriptions',
        columns: [
          col('cancelled_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_trial', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('trial'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('status_changed_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('tenant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('trial_ends_at', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('valid_from', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('valid_until', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('subscriptions_period_valid_879868a3', sql`valid_until >= valid_from`),
          checkExpression(
            'subscriptions_status_check_a4040f55',
            sql`"status" IN ('trial', 'active', 'expired', 'suspended', 'cancelled')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'tenant_databases',
        columns: [
          col('connection_mode', 'text', {
            notNull: true,
            default: lit('url'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('db_url_encrypted', 'bytea', { codecRef: { codecId: 'pg/bytea@1' } }),
          col('encryption_key_id', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('health', 'text', {
            notNull: true,
            default: lit('unknown'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('host', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('last_checked_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('last_error', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('migration_version', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('tenant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('url_replaced_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('url_replaced_by', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['tenant_id']),
          checkExpression(
            'tenant_databases_connection_mode_check_357e1ffc',
            sql`"connection_mode" IN ('shared', 'url', 'isolated')`,
          ),
          checkExpression(
            'tenant_databases_health_check_c25a2cbe',
            sql`"health" IN ('unknown', 'connected', 'unreachable')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'tenant_modules',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('enabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('enabled_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('enabled_by', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('module_code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tenant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('valid_until_override', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [primaryKey(['tenant_id', 'module_code'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'tenant_usage_snapshots',
        columns: [
          col('db_bytes', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8number@1' } }),
          col('files_bytes', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8number@1' } }),
          col('id', 'BIGSERIAL', { notNull: true, codecRef: { codecId: 'pg/int8number@1' } }),
          col('measured_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('staff_users_count', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('students_count', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tenant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'tenants',
        columns: [
          col('activated_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('archived_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('city', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('contact_email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('contact_phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('logo_file_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('modules_version', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('draft'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('status_reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('suspended_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('wizard_step', 'int2', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int2@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'tenants_institution_type_check_b7837b4f',
            sql`"institution_type" IN ('school', 'college', 'coaching', 'other')`,
          ),
          checkExpression(
            'tenants_slug_format_3af81f24',
            sql`slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'`,
          ),
          checkExpression(
            'tenants_status_check_5ad59281',
            sql`"status" IN ('draft', 'provisioning', 'active', 'suspended', 'archived')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'auth_tokens',
        constraint: 'auth_tokens_access_token_hash_key',
        columns: ['access_token_hash'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'auth_tokens',
        constraint: 'auth_tokens_refresh_token_hash_key',
        columns: ['refresh_token_hash'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'idempotency_keys',
        constraint: 'idempotency_keys_scope_key_key',
        columns: ['scope', 'key'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'payment_entries',
        constraint: 'payment_entries_provider_provider_ref_key',
        columns: ['provider', 'provider_ref'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'platform_users',
        constraint: 'platform_users_email_key',
        columns: ['email'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'subscriptions',
        constraint: 'subscriptions_tenant_id_key',
        columns: ['tenant_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'tenants',
        constraint: 'tenants_slug_key',
        columns: ['slug'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_actor_id_idx_69a2164d',
        columns: ['actor_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_actor_id_occurred_at_idx_ea4e8e13',
        columns: ['actor_id', 'occurred_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_module_occurred_at_idx_8d368da4',
        columns: ['module', 'occurred_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_tenant_id_idx_41c0d441',
        columns: ['tenant_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_tenant_id_occurred_at_idx_5b6ff133',
        columns: ['tenant_id', 'occurred_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'auth_tokens',
        index: 'auth_tokens_refresh_expires_at_idx_d58c5ae4',
        columns: ['refresh_expires_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'auth_tokens',
        index: 'auth_tokens_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'idempotency_keys',
        index: 'idempotency_keys_expires_at_idx_35365ada',
        columns: ['expires_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'module_actions',
        index: 'module_actions_module_code_idx_9c437afe',
        columns: ['module_code'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_paid_on_idx_f38830a1',
        columns: ['paid_on'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_proof_file_id_idx_24017c91',
        columns: ['proof_file_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_recorded_by_idx_170cb200',
        columns: ['recorded_by'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_reference_unique_e8473e75',
        columns: ['tenant_id', 'reference_no'],
        extras: { where: sql`reference_no IS NOT NULL AND status <> 'void'`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_subscription_id_idx_1e74615f',
        columns: ['subscription_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_tenant_id_idx_41c0d441',
        columns: ['tenant_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_tenant_id_paid_on_idx_a924e098',
        columns: ['tenant_id', 'paid_on'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_verified_by_idx_f6af2456',
        columns: ['verified_by'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_entries',
        index: 'payment_entries_voided_by_idx_f220418c',
        columns: ['voided_by'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'platform_users',
        index: 'platform_users_created_by_idx_e13bb8bf',
        columns: ['created_by'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stored_files',
        index: 'stored_files_tenant_id_idx_41c0d441',
        columns: ['tenant_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stored_files',
        index: 'stored_files_uploaded_by_idx_2a77c639',
        columns: ['uploaded_by'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tenant_databases',
        index: 'tenant_databases_url_replaced_by_idx_945e117e',
        columns: ['url_replaced_by'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tenant_modules',
        index: 'tenant_modules_enabled_by_idx_71a7d09a',
        columns: ['enabled_by'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tenant_modules',
        index: 'tenant_modules_module_code_idx_9c437afe',
        columns: ['module_code'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tenant_modules',
        index: 'tenant_modules_tenant_id_idx_41c0d441',
        columns: ['tenant_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tenant_usage_snapshots',
        index: 'tenant_usage_snapshots_tenant_id_idx_41c0d441',
        columns: ['tenant_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tenant_usage_snapshots',
        index: 'tenant_usage_snapshots_tenant_id_measured_at_idx_3c1f0ee0',
        columns: ['tenant_id', 'measured_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tenants',
        index: 'tenants_created_by_idx_e13bb8bf',
        columns: ['created_by'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tenants',
        index: 'tenants_logo_file_id_idx_e2d6c2a8',
        columns: ['logo_file_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tenants',
        index: 'tenants_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'audit_logs',
        foreignKey: {
          name: 'audit_logs_actor_id_fkey',
          columns: ['actor_id'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'audit_logs',
        foreignKey: {
          name: 'audit_logs_tenant_id_fkey',
          columns: ['tenant_id'],
          references: { schema: 'public', table: 'tenants', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'auth_tokens',
        foreignKey: {
          name: 'auth_tokens_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'module_actions',
        foreignKey: {
          name: 'module_actions_module_code_fkey',
          columns: ['module_code'],
          references: { schema: 'public', table: 'modules', columns: ['code'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_entries',
        foreignKey: {
          name: 'payment_entries_proof_file_id_fkey',
          columns: ['proof_file_id'],
          references: { schema: 'public', table: 'stored_files', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_entries',
        foreignKey: {
          name: 'payment_entries_recorded_by_fkey',
          columns: ['recorded_by'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_entries',
        foreignKey: {
          name: 'payment_entries_subscription_id_fkey',
          columns: ['subscription_id'],
          references: { schema: 'public', table: 'subscriptions', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_entries',
        foreignKey: {
          name: 'payment_entries_tenant_id_fkey',
          columns: ['tenant_id'],
          references: { schema: 'public', table: 'tenants', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_entries',
        foreignKey: {
          name: 'payment_entries_verified_by_fkey',
          columns: ['verified_by'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_entries',
        foreignKey: {
          name: 'payment_entries_voided_by_fkey',
          columns: ['voided_by'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'platform_users',
        foreignKey: {
          name: 'platform_users_created_by_fkey',
          columns: ['created_by'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stored_files',
        foreignKey: {
          name: 'stored_files_tenant_id_fkey',
          columns: ['tenant_id'],
          references: { schema: 'public', table: 'tenants', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stored_files',
        foreignKey: {
          name: 'stored_files_uploaded_by_fkey',
          columns: ['uploaded_by'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'subscriptions',
        foreignKey: {
          name: 'subscriptions_tenant_id_fkey',
          columns: ['tenant_id'],
          references: { schema: 'public', table: 'tenants', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tenant_databases',
        foreignKey: {
          name: 'tenant_databases_url_replaced_by_fkey',
          columns: ['url_replaced_by'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tenant_databases',
        foreignKey: {
          name: 'tenant_databases_tenant_id_fkey',
          columns: ['tenant_id'],
          references: { schema: 'public', table: 'tenants', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tenant_modules',
        foreignKey: {
          name: 'tenant_modules_enabled_by_fkey',
          columns: ['enabled_by'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tenant_modules',
        foreignKey: {
          name: 'tenant_modules_module_code_fkey',
          columns: ['module_code'],
          references: { schema: 'public', table: 'modules', columns: ['code'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tenant_modules',
        foreignKey: {
          name: 'tenant_modules_tenant_id_fkey',
          columns: ['tenant_id'],
          references: { schema: 'public', table: 'tenants', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tenant_usage_snapshots',
        foreignKey: {
          name: 'tenant_usage_snapshots_tenant_id_fkey',
          columns: ['tenant_id'],
          references: { schema: 'public', table: 'tenants', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tenants',
        foreignKey: {
          name: 'tenants_created_by_fkey',
          columns: ['created_by'],
          references: { schema: 'public', table: 'platform_users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tenants',
        foreignKey: {
          name: 'tenants_logo_file_id_fkey',
          columns: ['logo_file_id'],
          references: { schema: 'public', table: 'stored_files', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
