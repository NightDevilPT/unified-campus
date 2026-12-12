import { logger } from "@/lib/services/logger/logger.service";
import { encryptSecret } from "@/utils/secret";
import type { Seed } from "./index";

const log = logger.child("seed:tenants");

type Health = "unknown" | "connected" | "unreachable";
type Demo = {
  name: string;
  slug: string;
  type: "school" | "college" | "coaching" | "other";
  city: string;
  status: "draft" | "active" | "suspended";
  // Subscription: days from today until it ends (negative = already ended). Omitted on a draft.
  sub?: {
    status: "trial" | "active" | "expired" | "suspended";
    endsInDays: number;
    trial?: boolean;
  };
  optional: string[]; // optional modules switched on, on top of the 13 core ones
  db?: { envUrl?: string; health: Health; error?: string }; // envUrl: name of the .env value that holds a real URL
};

// Sample institutions for development: they show every state of the institutions list (wireframe B2).
// The health values are sample values, not real checks: the connection test comes with the wizard.
// A tenant that has an .env URL (TENANT_DATABASE_URL, TENANT_DATABASE_URL_2) is stored with that real
// URL; the others get a placeholder URL that points nowhere.
const demo: Demo[] = [
  {
    name: "Northfield Academy",
    slug: "northfield",
    type: "school",
    city: "Pune",
    status: "active",
    sub: { status: "active", endsInDays: 365 },
    optional: ["front_office", "transport", "library"],
    db: { envUrl: "TENANT_DATABASE_URL", health: "connected" },
  },
  {
    name: "Riverside College",
    slug: "riverside",
    type: "college",
    city: "Nagpur",
    status: "active",
    sub: { status: "active", endsInDays: 570 },
    optional: ["front_office", "hostel", "library", "hr"],
    db: { envUrl: "TENANT_DATABASE_URL_2", health: "connected" },
  },
  {
    name: "Summit Institute",
    slug: "summit",
    type: "coaching",
    city: "Kota",
    status: "active",
    sub: { status: "trial", endsInDays: 8, trial: true },
    optional: [],
    db: { health: "unknown" },
  },
  {
    name: "Greenfield Public School",
    slug: "greenfield",
    type: "school",
    city: "Jaipur",
    status: "active",
    sub: { status: "active", endsInDays: 20 },
    optional: ["transport"],
    db: { health: "connected" },
  },
  {
    name: "Lakeview Academy",
    slug: "lakeview",
    type: "school",
    city: "Bhopal",
    status: "active",
    sub: { status: "expired", endsInDays: -12 },
    optional: ["transport"],
    db: { health: "connected" },
  },
  {
    name: "Harbor College",
    slug: "harbor",
    type: "college",
    city: "Mumbai",
    status: "active",
    sub: { status: "expired", endsInDays: -68 },
    optional: ["hostel", "library"],
    db: { health: "unreachable", error: "Connection refused" },
  },
  {
    name: "Cedar Coaching Centre",
    slug: "cedar",
    type: "coaching",
    city: "Indore",
    status: "suspended",
    sub: { status: "active", endsInDays: 50 },
    optional: [],
    db: { health: "connected" },
  },
  {
    name: "Oakridge International School",
    slug: "oakridge",
    type: "school",
    city: "Bengaluru",
    status: "active",
    sub: { status: "active", endsInDays: 410 },
    optional: ["front_office", "transport", "library", "communication"],
    db: { health: "connected" },
  },
  {
    name: "Maple Leaf Academy",
    slug: "mapleleaf",
    type: "school",
    city: "Chandigarh",
    status: "active",
    sub: { status: "active", endsInDays: 280 },
    optional: ["transport"],
    db: { health: "connected" },
  },
  {
    name: "Silverline College of Arts",
    slug: "silverline",
    type: "college",
    city: "Kolkata",
    status: "active",
    sub: { status: "active", endsInDays: 190 },
    optional: ["library", "hostel", "hr", "payroll"],
    db: { health: "connected" },
  },
  {
    name: "Pinecrest Public School",
    slug: "pinecrest",
    type: "school",
    city: "Shimla",
    status: "active",
    sub: { status: "active", endsInDays: 14 },
    optional: ["transport"],
    db: { health: "connected" },
  },
  {
    name: "Horizon Coaching Institute",
    slug: "horizon",
    type: "coaching",
    city: "Hyderabad",
    status: "active",
    sub: { status: "trial", endsInDays: 21, trial: true },
    optional: [],
    db: { health: "unknown" },
  },
  {
    name: "Evergreen Junior College",
    slug: "evergreen",
    type: "college",
    city: "Chennai",
    status: "active",
    sub: { status: "active", endsInDays: 25 },
    optional: ["library"],
    db: { health: "connected" },
  },
  {
    name: "Starlight Convent School",
    slug: "starlight",
    type: "school",
    city: "Lucknow",
    status: "active",
    sub: { status: "expired", endsInDays: -30 },
    optional: ["transport", "front_office"],
    db: { health: "connected" },
  },
  {
    name: "Redwood Technical Institute",
    slug: "redwood",
    type: "college",
    city: "Surat",
    status: "active",
    sub: { status: "active", endsInDays: 330 },
    optional: ["inventory", "library", "hr"],
    db: { health: "connected" },
  },
  {
    name: "Bluebell Kindergarten and School",
    slug: "bluebell",
    type: "school",
    city: "Ahmedabad",
    status: "active",
    sub: { status: "active", endsInDays: 120 },
    optional: ["transport", "communication"],
    db: { health: "unreachable", error: "Connection timed out" },
  },
  {
    name: "Crestview Commerce Classes",
    slug: "crestview",
    type: "coaching",
    city: "Patna",
    status: "suspended",
    sub: { status: "suspended", endsInDays: 60 },
    optional: [],
    db: { health: "connected" },
  },
  {
    name: "Heritage Girls College",
    slug: "heritage",
    type: "college",
    city: "Jodhpur",
    status: "active",
    sub: { status: "active", endsInDays: 500 },
    optional: ["hostel", "library", "front_office"],
    db: { health: "connected" },
  },
  {
    name: "Sunrise Montessori",
    slug: "sunrise",
    type: "other",
    city: "Goa",
    status: "active",
    sub: { status: "trial", endsInDays: 4, trial: true },
    optional: [],
    db: { health: "unknown" },
  },
  {
    name: "Delta Public School",
    slug: "delta",
    type: "school",
    city: "Ranchi",
    status: "active",
    sub: { status: "expired", endsInDays: -150 },
    optional: ["transport"],
    db: { health: "connected" },
  },
  {
    name: "Orchid Medical Academy",
    slug: "orchid",
    type: "college",
    city: "Kochi",
    status: "active",
    sub: { status: "active", endsInDays: 240 },
    optional: ["hostel", "library", "inventory", "hr", "payroll"],
    db: { health: "connected" },
  },
  {
    name: "Zenith Skills Institute",
    slug: "zenith",
    type: "other",
    city: "Noida",
    status: "draft",
    optional: [],
  },
  {
    name: "Lotus Valley School",
    slug: "lotusvalley",
    type: "school",
    city: "Dehradun",
    status: "draft",
    optional: [],
  },
  {
    name: "Brookside International",
    slug: "brookside",
    type: "school",
    city: "Delhi",
    status: "draft",
    optional: [],
  }, // wizard not finished: no subscription, no database
];

const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

// Adds the sample institutions that are missing (matched by slug). An institution that already exists
// is left alone, so a re-run never undoes a change made in the app. Development only.
export const tenantsSeed: Seed = {
  name: "tenants",
  clean: true, // true: delete this step's rows first (development only)
  seed: false, // false: skip this step
  async run(db) {
    if (process.env.NODE_ENV === "production") {
      log.warn("sample institutions are not created in production");
      return;
    }
    const keyId = process.env.SECRETS_ENCRYPTION_KEY_ID;
    const keys = JSON.parse(
      process.env.SECRETS_ENCRYPTION_KEYS ?? "{}",
    ) as Record<string, string>;
    const key = keyId ? keys[keyId] : undefined;
    if (!keyId || !key)
      throw new Error(
        "SECRETS_ENCRYPTION_KEY_ID and SECRETS_ENCRYPTION_KEYS must be set in .env",
      );

    const admin = await db.orm.public.PlatformUser.where({ status: "active" })
      .orderBy([(r) => r.createdAt.asc()])
      .first();
    if (!admin)
      throw new Error(
        "tenants: create the Super Admin first (seed super-admin)",
      );

    const core = (
      await db.orm.public.Module.where({
        moduleType: "core",
        isActive: true,
      }).all()
    ).map((m) => m.code);
    if (!core.length) throw new Error("tenants: seed the modules first");
    const optionalKnown = new Set(
      (
        await db.orm.public.Module.where({
          moduleType: "optional",
          isActive: true,
        }).all()
      ).map((m) => m.code),
    );

    let created = 0;
    for (const d of demo) {
      if (await db.orm.public.Tenant.where({ slug: d.slug }).first()) continue;
      const now = new Date();
      const unknown = d.optional.find((code) => !optionalKnown.has(code));
      if (unknown)
        throw new Error(
          `tenants: "${unknown}" is not an active optional module`,
        );

      await db.transaction(async (tx) => {
        const { Tenant, Subscription, TenantDatabase, TenantModule } =
          tx.orm.public;
        const tenant = await Tenant.create({
          name: d.name,
          slug: d.slug,
          institutionType: d.type,
          city: d.city,
          contactEmail: `office@${d.slug}.example.com`,
          status: d.status,
          statusReason:
            d.status === "suspended"
              ? "Suspended by Super Admin (sample data)"
              : null,
          wizardStep: d.status === "draft" ? 1 : 3,
          createdById: admin.id,
          activatedAt: d.status === "draft" ? null : now,
          suspendedAt: d.status === "suspended" ? now : null,
        });
        if (d.sub) {
          const endsInDays = d.sub.endsInDays;
          await Subscription.create({
            tenantId: tenant.id,
            status: d.sub.status,
            isTrial: !!d.sub.trial,
            trialEndsAt: d.sub.trial ? day(endsInDays) : null,
            validFrom: day(Math.min(endsInDays - 365, -1)),
            validUntil: day(endsInDays),
            statusChangedAt: now,
          });
          for (const moduleCode of [...core, ...d.optional]) {
            await TenantModule.create({
              tenantId: tenant.id,
              moduleCode,
              enabled: true,
              enabledAt: now,
              enabledById: admin.id,
            });
          }
        }
        if (d.db) {
          const real = d.db.envUrl
            ? process.env[d.db.envUrl]?.trim()
            : undefined;
          const url =
            real ||
            `postgresql://demo_user:demo_password@db-${d.slug}.example.invalid:5432/${d.slug}`;
          await TenantDatabase.create({
            tenantId: tenant.id,
            connectionMode: "url",
            dbUrlEncrypted: encryptSecret(url, key),
            encryptionKeyId: keyId,
            host: new URL(url).hostname,
            health: d.db.health,
            lastCheckedAt: d.db.health === "unknown" ? null : now,
            lastError: d.db.error ?? null,
          });
        }
      });
      created++;
    }
    log.success("sample institutions in place", {
      total: demo.length,
      created,
    });
  },
};
