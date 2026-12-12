import { levelOf } from "@/lib/permissions";
import { logger } from "@/lib/services/logger/logger.service";
import type { Seed } from "./index";

const log = logger.child("seed:module-actions");

type Action = [code: string, name: string, description?: string];

// The actions of each module (PRD 5.6 catalog and the Tenant Admin matrix). Per module the order is
// the sort order: view first, then create and change, then delete and output, then settings.
// `settings` is what the Full control level adds. Which level holds which action is decided by the
// permission engine (task 13), not stored here. Optional modules other than Front Office have no
// actions yet: add them with the module.
//
// How to change this list later (then run `npm run platform:seed`; nothing is deleted):
//   add an action      add a line, and its level in lib/permissions if its code is new. Tenant Admins get it
//                      at once; custom roles do not (it starts off).
//   change a label     edit the name, description or position. The code stays, so roles are untouched.
//   retire an action   remove its line. It becomes is_active = false and the seed logs it as a warning.
//   rename a code      never. The code is the id roles refer to: add the new code and retire the old one.
//   never reuse a code for a different meaning; a role that held it would gain the new power.
const actions: Record<string, Action[]> = {
  dashboard: [
    ["read", "View dashboard"],
    ["settings", "Choose widgets", "Pick which widgets the dashboard shows."],
  ],
  academic_setup: [
    ["read", "View academic setup"],
    ["create", "Create", "Academic years, classes and sections (or programs, semesters and batches), subjects."],
    ["update", "Update"],
    ["delete", "Delete"],
    ["settings", "Class settings", "Per-class settings such as capacity."],
  ],
  roles_permissions: [
    ["read", "View roles"],
    ["create", "Create role"],
    ["update", "Update role"],
    ["delete", "Delete role"],
    ["assign", "Assign to users"],
    ["settings", "Role hierarchy rules"],
  ],
  user_management: [
    ["read", "View users"],
    ["create", "Create user"],
    ["update", "Update user"],
    ["delete", "Delete user"],
    ["activate", "Activate or deactivate"],
    ["reset_password", "Reset password"],
    ["settings", "Login and password rules"],
  ],
  student: [
    ["read", "View list and profile"],
    ["create", "Create"],
    ["update", "Update"],
    ["promote", "Promote"],
    ["link_parent", "Link parent"],
    ["import", "Import", "Bulk import from a file."],
    ["delete", "Delete"],
    ["export", "Export"],
    ["print_id_card", "Print ID card"],
    ["transfer_certificate", "Transfer certificate"],
    ["settings", "Form fields and admission number format"],
  ],
  teacher: [
    ["read", "View list and profile"],
    ["create", "Create"],
    ["update", "Update"],
    ["assign_class", "Assign classes"],
    ["assign_subject", "Assign subjects"],
    ["set_class_teacher", "Set class teacher"],
    ["delete", "Delete"],
    ["export", "Export"],
    ["settings", "Form fields"],
  ],
  attendance: [
    ["read", "View records"],
    ["mark", "Mark attendance"],
    ["update", "Update"],
    ["delete", "Delete"],
    ["export", "Export"],
    ["send_alerts", "Send alerts"],
    ["settings", "Working days and alert rules"],
  ],
  timetable: [
    ["read", "View timetable"],
    ["create", "Create"],
    ["update", "Update"],
    ["delete", "Delete"],
    ["publish", "Publish"],
    ["print", "Print"],
    ["settings", "Periods and bell times"],
  ],
  exam: [
    ["read", "View exams and results"],
    ["create", "Create exam"],
    ["enter_marks", "Enter marks"],
    ["update_marks", "Update marks"],
    ["delete", "Delete"],
    ["publish_results", "Publish results"],
    ["print_report_card", "Print report card"],
    ["export", "Export"],
    ["settings", "Grading scheme"],
  ],
  fee: [
    ["read", "View structure and status"],
    ["create_structure", "Create structure"],
    ["collect", "Collect payment"],
    ["update", "Update"],
    ["delete", "Delete"],
    ["refund", "Refund"],
    ["print_receipt", "Print receipt"],
    ["send_reminders", "Send due reminders"],
    ["export", "Export"],
    ["settings", "Fee heads, discounts and late fee rules"],
  ],
  leave: [
    ["read", "View leave and balances"],
    ["apply", "Apply for leave"],
    ["update_own", "Update own request"],
    ["approve", "Approve"],
    ["reject", "Reject"],
    ["cancel", "Cancel"],
    ["export", "Export"],
    ["settings", "Leave types and balances"],
  ],
  notice: [
    ["read", "Read notices"],
    ["create", "Create"],
    ["update", "Update"],
    ["delete", "Delete"],
    ["publish", "Publish"],
    ["target_audience", "Target audience"],
    ["settings", "Notice categories"],
  ],
  report: [
    ["read", "View reports"],
    ["export", "Export to Excel and PDF"],
    ["print", "Print"],
    ["settings", "Saved filters"],
  ],
  front_office: [
    ["read", "View inquiries and visitor logs"],
    ["create", "Create"],
    ["update", "Update"],
    ["delete", "Delete"],
    ["export", "Export"],
    ["settings", "Inquiry sources"],
  ],
};

// Keeps the table equal to the catalog above: adds new actions, fixes changed ones, and retires
// (is_active = false) an action that left the catalog. Rows are never deleted, so a re-run is safe.
export const moduleActionsSeed: Seed = {
  name: "module-actions",
  clean: false, // true: delete this step's rows first (development only)
  seed: true, // false: skip this step
  async run(db) {
    const table = db.orm.public.ModuleAction;

    // Catch a typo before it reaches the table: unknown module, bad or repeated code.
    const known = new Set((await db.orm.public.Module.where((r) => r.code.isNotNull()).all()).map((m) => m.code));
    for (const [moduleCode, list] of Object.entries(actions)) {
      if (!known.has(moduleCode)) throw new Error(`module-actions: "${moduleCode}" is not in the modules seed`);
      const codes = list.map(([code]) => code);
      const bad = codes.find((code) => !/^[a-z][a-z0-9_]*$/.test(code));
      if (bad) throw new Error(`module-actions: ${moduleCode}/${bad} is not snake_case`);
      const repeated = codes.find((code, i) => codes.indexOf(code) !== i);
      if (repeated) throw new Error(`module-actions: ${moduleCode}/${repeated} is listed twice`);
      for (const code of codes) levelOf(moduleCode, code); // throws when the action has no level yet
    }

    const existing = new Map(
      (await table.where((r) => r.moduleCode.isNotNull()).all()).map((row) => [`${row.moduleCode}/${row.actionCode}`, row]),
    );
    const listed = new Set<string>();
    let created = 0;
    let updated = 0;

    for (const [moduleCode, list] of Object.entries(actions)) {
      for (const [index, [actionCode, name, description]] of list.entries()) {
        const key = `${moduleCode}/${actionCode}`;
        const sortOrder = index + 1;
        const desc = description ?? null;
        listed.add(key);
        const row = existing.get(key);
        if (!row) {
          await table.create({ moduleCode, actionCode, name, description: desc, sortOrder });
          created++;
        } else if (row.name !== name || (row.description ?? null) !== desc || row.sortOrder !== sortOrder || !row.isActive) {
          await table.where({ moduleCode, actionCode }).updateAll({ name, description: desc, sortOrder, isActive: true });
          updated++;
        }
      }
    }

    const retiredKeys: string[] = [];
    for (const [key, row] of existing) {
      if (listed.has(key) || !row.isActive) continue;
      await table.where({ moduleCode: row.moduleCode, actionCode: row.actionCode }).updateAll({ isActive: false });
      retiredKeys.push(key);
    }
    if (retiredKeys.length) log.warn("actions retired (roles that held them lose them)", retiredKeys);
    log.success("module actions in sync", { total: listed.size, created, updated, retired: retiredKeys.length });
  },
};
