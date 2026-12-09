/* The `events` columns My Event reads. Hosts can read the whole row under RLS,
   so the app must name only what it displays: never `*`, and never staff-only
   or payment-processor columns (internal notes, autopay ids, pay token,
   custom fields). Price columns are requested only when financials are shown. */

export const EVENT_ACCOUNT_COLUMNS = 'id, event_type_id, hide_financials, package_id';

export const EVENT_PRICE_COLUMNS = [
  'package_price_override',
  'package_price_locked',
  'travel_fee',
  'overtime_fee',
  'discount1_label',
  'discount1_amount',
  'discount2_label',
  'discount2_amount',
  'billing_terms',
].join(', ');

export const EVENT_COLUMNS_NEVER_READ = [
  'internal_notes',
  'custom_fields',
  'pay_token',
  'autopay_vault_id',
  'autopay_customer_id',
  'autopay_consent_ip',
  'autopay_consent_user_agent',
] as const;

export function columnList(select: string): string[] {
  return select
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}
