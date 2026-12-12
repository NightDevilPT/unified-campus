import { logger } from "@/lib/services/logger/logger.service";
import type { Seed } from "./index";

const log = logger.child("seed:modules");

type ModuleType = "core" | "optional";

// The 21 product modules (Database Design 3.5). The order here is the sort order.
const modules: [code: string, name: string, type: ModuleType][] = [
  ["dashboard", "Dashboard", "core"],
  ["academic_setup", "Academic Setup", "core"],
  ["roles_permissions", "Roles and Permissions", "core"],
  ["user_management", "User Management", "core"],
  ["student", "Student", "core"],
  ["teacher", "Teacher", "core"],
  ["attendance", "Attendance", "core"],
  ["timetable", "Timetable", "core"],
  ["exam", "Exam", "core"],
  ["fee", "Fee", "core"],
  ["leave", "Leave", "core"],
  ["notice", "Notice", "core"],
  ["report", "Report", "core"],
  ["front_office", "Front Office", "optional"],
  ["transport", "Transport", "optional"],
  ["hostel", "Hostel", "optional"],
  ["library", "Library", "optional"],
  ["inventory", "Inventory", "optional"],
  ["hr", "HR", "optional"],
  ["payroll", "Payroll", "optional"],
  ["communication", "Communication", "optional"],
];

// Keeps the table equal to the list above: adds new modules, fixes changed ones, and retires
// (is_active = false) a module that left the list. Rows are never deleted, so a re-run is safe.
// A module code is an id other tables point at (tenant_modules, module_actions): never rename or reuse one.
export const modulesSeed: Seed = {
  name: "modules",
  clean: false, // true: delete this step's rows first (development only)
  seed: true, // false: skip this step
  async run(db) {
    const table = db.orm.public.Module;
    const repeated = modules.map(([code]) => code).find((code, i, all) => all.indexOf(code) !== i);
    if (repeated) throw new Error(`modules: "${repeated}" is listed twice`);

    const existing = new Map((await table.where((r) => r.code.isNotNull()).all()).map((row) => [row.code, row]));
    let created = 0;
    let updated = 0;

    for (const [index, [code, name, moduleType]] of modules.entries()) {
      const sortOrder = index + 1;
      const row = existing.get(code);
      if (!row) {
        await table.create({ code, name, moduleType, sortOrder });
        created++;
      } else if (row.name !== name || row.moduleType !== moduleType || row.sortOrder !== sortOrder || !row.isActive) {
        await table.where({ code }).updateAll({ name, moduleType, sortOrder, isActive: true });
        updated++;
      }
    }

    const listed = new Set(modules.map(([code]) => code));
    let retired = 0;
    for (const row of existing.values()) {
      if (listed.has(row.code) || !row.isActive) continue;
      await table.where({ code: row.code }).updateAll({ isActive: false });
      retired++;
    }
    log.success("modules in sync", { total: modules.length, created, updated, retired });
  },
};
