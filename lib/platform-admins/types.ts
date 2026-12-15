// Types of the platform admins feature (people who sign in to the Super Admin portal). `import type` from the browser too.
export type AdminStatus = "invited" | "active" | "disabled";

export type AdminView = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: AdminStatus; // invited: added but has not chosen a password yet
  lastSignInAt: string | null; // ISO time; null: never signed in
  isSelf: boolean; // the signed-in admin (cannot disable themselves)
};

// After adding an admin: whether the invite email could be sent (it can be sent again from the row menu).
export type CreateAdminResult = { admin: AdminView; inviteSent: boolean };

// After a row action: `emailed` is set when the action sends a link.
export type AdminChangeResult = { admin: AdminView; emailed: boolean | null };
