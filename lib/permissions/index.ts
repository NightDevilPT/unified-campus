import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import type { CatalogLevel, CatalogModule, PermissionCatalog, PermissionLevel } from "./types";

export const LEVELS: CatalogLevel[] = [
  { code: "viewer", name: "Viewer" },
  { code: "editor", name: "Editor" },
  { code: "manager", name: "Manager" },
  { code: "full_control", name: "Full control" },
];

// The lowest level that allows an action (PRD 5.6). Most actions follow their code...
const levelByAction: Record<string, PermissionLevel> = {
  read: "viewer",
  create: "editor",
  update: "editor",
  delete: "manager",
  export: "manager",
  print: "manager",
  publish: "manager",
  settings: "full_control",
};

// ...and an action that differs, or exists in one module only, is listed here as "module.action".
const levelByModuleAction: Record<string, PermissionLevel> = {
  "roles_permissions.assign": "manager",
  "user_management.activate": "manager",
  "user_management.reset_password": "manager",
  "student.promote": "editor",
  "student.link_parent": "editor",
  "student.import": "editor",
  "student.print_id_card": "manager",
  "student.transfer_certificate": "manager",
  "teacher.assign_class": "editor",
  "teacher.assign_subject": "editor",
  "teacher.set_class_teacher": "editor",
  "attendance.mark": "editor",
  "attendance.send_alerts": "manager",
  "exam.enter_marks": "editor",
  "exam.update_marks": "editor",
  "exam.publish_results": "manager",
  "exam.print_report_card": "manager",
  "fee.create_structure": "editor",
  "fee.collect": "editor",
  "fee.refund": "manager",
  "fee.print_receipt": "manager",
  "fee.send_reminders": "manager",
  "leave.apply": "viewer",
  "leave.update_own": "editor",
  "leave.approve": "manager",
  "leave.reject": "manager",
  "leave.cancel": "manager",
  "notice.target_audience": "manager",
};

// An action with no level is a mistake, so it throws (the seed checks every action with this).
export const levelOf = (moduleCode: string, actionCode: string): PermissionLevel => {
  const level = levelByModuleAction[`${moduleCode}.${actionCode}`] ?? levelByAction[actionCode];
  if (!level) throw new Error(`No level for ${moduleCode}.${actionCode}: add it in lib/permissions/index.ts`);
  return level;
};

// Every active module that has actions, with each action under its lowest level.
export const getPermissionCatalog = async (db: PlatformDb = dbService.platform()): Promise<PermissionCatalog> => {
  const [modules, actions] = await Promise.all([
    db.orm.public.Module.where({ isActive: true }).orderBy([(r) => r.sortOrder.asc()]).all(),
    db.orm.public.ModuleAction.where({ isActive: true }).orderBy([(r) => r.sortOrder.asc()]).all(),
  ]);

  const result: CatalogModule[] = [];
  for (const mod of modules) {
    const own = actions.filter((a) => a.moduleCode === mod.code);
    if (!own.length) continue;
    const levels: CatalogModule["levels"] = { viewer: [], editor: [], manager: [], full_control: [] };
    for (const action of own) levels[levelOf(mod.code, action.actionCode)].push({ code: action.actionCode, name: action.name });
    result.push({ code: mod.code, name: mod.name, levels });
  }
  return { levels: LEVELS, modules: result };
};
