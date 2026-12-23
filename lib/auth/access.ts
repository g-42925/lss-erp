import Feature from "@/models/feature";
import Assignment from "@/models/Assignment";
import {
  ALL_FEATURE_LINKS,
  isSuperAdminOnlyFeature,
  normalizeFeatureLink,
} from "@/lib/features/catalog";

export interface AccessResult {
  pages: Record<string, string[]>;
  featureLinks: string[];
  superAdminOnlyLinks: string[];
}

interface FeatureConfig {
  isSuperAdminOnly?: boolean;
  allowedRoleIds?: unknown[];
}

function mergeFeatureConfig(
  map: Map<string, FeatureConfig>,
  link: string,
  config: FeatureConfig
) {
  const existing = map.get(link);
  if (!existing) {
    map.set(link, {
      isSuperAdminOnly: Boolean(config.isSuperAdminOnly),
      allowedRoleIds: [...(config.allowedRoleIds ?? [])],
    });
    return;
  }
  existing.isSuperAdminOnly = Boolean(existing.isSuperAdminOnly || config.isSuperAdminOnly);
  const ids = new Set([...(existing.allowedRoleIds ?? []), ...(config.allowedRoleIds ?? [])].map(String));
  existing.allowedRoleIds = Array.from(ids);
}

export async function computeAccess(user: {
  isSuperAdmin: boolean;
  roleId: unknown;
}): Promise<AccessResult> {
  const catalogLinks = new Set(ALL_FEATURE_LINKS);
  const features = await Feature.find({}, { link: 1, isSuperAdminOnly: 1, allowedRoleIds: 1 }).lean();
  const byLink = new Map<string, FeatureConfig>();
  for (const f of features as unknown as Array<{ link: string } & FeatureConfig>) {
    const link = normalizeFeatureLink(f.link);
    if (!catalogLinks.has(link)) continue;
    mergeFeatureConfig(byLink, link, f);
  }

  const featureLinks = ALL_FEATURE_LINKS;
  const superAdminOnlyLinks = featureLinks.filter((link) =>
    isSuperAdminOnlyFeature(link, byLink.get(link)?.isSuperAdminOnly)
  );

  if (user.isSuperAdmin) {
    return { pages: {}, featureLinks, superAdminOnlyLinks };
  }

  const roleId = String(user.roleId ?? "");
  const validObjectId = /^[a-fA-F0-9]{24}$/.test(roleId);
  const assignments = roleId && validObjectId ? await Assignment.find({ roleId }) : [];
  const pages: Record<string, string[]> = {};
  const permissionsByLink = new Map<string, string[]>();

  for (const assignment of assignments) {
    if (!assignment.link) continue;
    const link = normalizeFeatureLink(assignment.link);
    if (!catalogLinks.has(link)) continue;
    permissionsByLink.set(
      link,
      assignment.permissions?.length ? assignment.permissions : ["view"]
    );
  }

  for (const [link, permissions] of permissionsByLink) {
    if (!catalogLinks.has(link)) continue;
    const feature = byLink.get(link);
    if (isSuperAdminOnlyFeature(link, feature?.isSuperAdminOnly)) continue;

    const allowed = (feature?.allowedRoleIds ?? []).map((id) => String(id));
    if (allowed.length > 0 && !allowed.includes(roleId)) continue;

    pages[link] = permissions;
  }

  if (roleId) {
    for (const [link, feature] of byLink) {
      if (pages[link]) continue;
      if (isSuperAdminOnlyFeature(link, feature.isSuperAdminOnly)) continue;

      const allowed = (feature.allowedRoleIds ?? []).map((id) => String(id));
      if (allowed.length === 0 || !allowed.includes(roleId)) continue;

      pages[link] = permissionsByLink.get(link) ?? ["view"];
    }
  }

  return { pages, featureLinks, superAdminOnlyLinks };
}

export async function syncFeatureCatalog(): Promise<void> {
  const { FEATURE_CATALOG, LEGACY_LINK_ALIASES, ALL_FEATURE_LINKS: catalogLinks } =
    await import("@/lib/features/catalog");

  await Feature.bulkWrite(
    FEATURE_CATALOG.map((f) => ({
      updateOne: {
        filter: { link: f.link },
        update: {
          $set: {
            name: f.name,
            group: f.group,
            link: f.link,
          },
          $setOnInsert: {
            isSuperAdminOnly: f.isSuperAdminOnly ?? false,
            allowedRoleIds: [],
          },
        },
        upsert: true,
      },
    }))
  );

  for (const [legacyLink, currentLink] of Object.entries(LEGACY_LINK_ALIASES)) {
    const legacyFeatures = await Feature.find({ link: legacyLink });
    if (legacyFeatures.length > 0) {
      const currentFeature = await Feature.findOne({ link: currentLink });
      if (currentFeature) {
        const mergedRoles = new Set<string>(
          (currentFeature.allowedRoleIds ?? []).map(String)
        );
        for (const legacy of legacyFeatures) {
          if (legacy.isSuperAdminOnly) currentFeature.isSuperAdminOnly = true;
          for (const id of legacy.allowedRoleIds ?? []) mergedRoles.add(String(id));
        }
        currentFeature.allowedRoleIds = Array.from(mergedRoles);
        await currentFeature.save();
      }
      await Feature.deleteMany({ link: legacyLink });
    }
    await Assignment.updateMany({ link: legacyLink }, { $set: { link: currentLink } });
  }

  const validLinks = Array.from(new Set(catalogLinks));
  await Feature.deleteMany({ link: { $nin: validLinks } });
  await Assignment.deleteMany({ link: { $nin: validLinks } });
}
