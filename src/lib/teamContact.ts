/* Who the "Your team" card names. Couples may not be allowed to read
   event_staff or employees (that depends on the XOS policies in place), so a
   denied, empty, or nameless read falls back to the company. */

export type StaffEmployee = { first_name: string | null; last_name: string | null };

export type StaffRow = {
  role: string | null;
  employee: StaffEmployee | StaffEmployee[] | null;
};

export type TeamPerson = { name: string; detail: string };

export const DEFAULT_COMPANY = 'Xpress Entertainment';

export function pickTeamPerson(input: {
  rows: StaffRow[] | null | undefined;
  denied: boolean;
  companyName: string | null | undefined;
  teamFallback: string;
  djFallback: string;
}): TeamPerson {
  const company = input.companyName?.trim() || DEFAULT_COMPANY;
  const fallback = { name: company, detail: input.teamFallback };
  if (input.denied || !input.rows?.length) return fallback;
  const rows = input.rows.map((row) => ({
    role: row.role,
    employee: Array.isArray(row.employee) ? row.employee[0] ?? null : row.employee,
  }));
  const named = rows.filter((row) => [row.employee?.first_name, row.employee?.last_name].some((part) => part?.trim()));
  if (!named.length) return fallback;
  const dj = named.find((row) => /dj|mc|entertain/i.test(row.role ?? '')) ?? named[0];
  const name = [dj.employee?.first_name?.trim(), dj.employee?.last_name?.trim()].filter(Boolean).join(' ');
  const role = dj.role?.trim() || input.djFallback;
  return { name, detail: `${role} · ${company}` };
}
