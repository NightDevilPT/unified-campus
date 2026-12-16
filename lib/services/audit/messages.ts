// Sentence templates for log rows, by action. An action with no template gets a generic sentence
// (see `describe` in audit.service.ts). Add a line here to word one action your own way.
//
// Placeholders: {actor} ("You", the name, or "System"), {entity}, {changes} (the "status from X to
// Y and ..." part), {action}, and any stored value as {after.email} or {before.status}.
export const messageTemplates: Record<string, string> = {
  "auth.sign_in": "{actor} signed in.",
  "auth.sign_out": "{actor} signed out.",
  "auth.failed_sign_in": "A sign-in attempt failed for {after.email}.",
  "auth.locked": "The account was locked after repeated failed sign-ins.",
  "auth.password_reset_requested":
    "A password reset link was sent to {after.email}.",
  "auth.password_reset": "{actor} reset the password with an emailed link.",
  "tenant.created": "{actor} added the institution {after.name} as a draft.",
  "tenant.activated": "{actor} activated the institution: {changes}.",
  "tenant.suspended": "{actor} suspended the institution: {changes}.",
  "tenant.resumed": "{actor} resumed the institution: {changes}.",
  "tenant.archived": "{actor} archived the institution: {changes}.",
  "tenant.database_replaced":
    "{actor} replaced the database of {after.name}: {changes}.",
  "admin.created":
    "{actor} added the platform admin {after.fullName} ({after.email}).",
  "admin.disabled": "{actor} disabled the platform admin {after.email}.",
  "admin.enabled": "{actor} enabled the platform admin {after.email}.",
  "admin.password_reset_sent":
    "{actor} sent a password reset link to {after.email}.",
  "admin.invite_resent": "{actor} sent the invite again to {after.email}.",
  "payment.recorded":
    "{actor} recorded a payment of {after.amount} {after.currency} ({after.method}) for {after.periodFrom} to {after.periodTo}.",
  "payment.updated": "{actor} corrected a payment: {changes}.",
  "payment.verified": "{actor} verified a payment: {changes}.",
  "payment.voided": "{actor} voided a payment: {changes}.",
  "tenant.modules_updated": "{actor} set the modules and validity: {changes}.",
};
