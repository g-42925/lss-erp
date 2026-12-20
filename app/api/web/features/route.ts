import { connectToDatabase } from "@/lib/mongodb";
import Feature from "@/models/feature";
import Role from "@/models/Role";
import Companie from "@/models/Companie";
import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/requireSuperAdmin";
import {
  ALL_FEATURE_LINKS,
  FEATURE_CATALOG,
  isAlwaysSuperAdminLink,
} from "@/lib/features/catalog";
import { syncFeatureCatalog } from "@/lib/auth/access";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSuperAdmin(request);
    if ("response" in auth) return auth.response;

    await connectToDatabase();
    await syncFeatureCatalog();

    const docs = await Feature.find(
      { link: { $in: ALL_FEATURE_LINKS } },
      { name: 1, group: 1, link: 1, isSuperAdminOnly: 1, allowedRoleIds: 1 }
    ).lean() as unknown as Array<{
      _id: unknown;
      name: string;
      group: string;
      link: string;
      isSuperAdminOnly?: boolean;
      allowedRoleIds?: unknown[];
    }>;
    const byLink = new Map(docs.map((d) => [d.link, d]));

    const groups: Array<{ _id: string; features: unknown[] }> = [];
    const groupMap = new Map<string, { _id: string; features: unknown[] }>();
    for (const def of FEATURE_CATALOG) {
      const doc = byLink.get(def.link);
      if (!doc) continue;
      let group = groupMap.get(def.group);
      if (!group) {
        group = { _id: def.group, features: [] };
        groupMap.set(def.group, group);
        groups.push(group);
      }
      group.features.push({
        _id: doc._id,
        name: def.name,
        link: def.link,
        isSuperAdminOnly: Boolean(doc.isSuperAdminOnly),
        allowedRoleIds: doc.allowedRoleIds ?? [],
      });
    }

    return NextResponse.json({
      noResult: false,
      message: "",
      result: groups,
      error: false,
    });
  } catch (error) {
    return NextResponse.json({ noResult: true, message: (error as Error).message, result: null, error: true });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireSuperAdmin(request);
    if ("response" in auth) return auth.response;

    await connectToDatabase();

    const body = await request.json();
    const link = typeof body?.link === "string" ? body.link.trim() : "";
    if (!link) {
      return NextResponse.json(
        { noResult: true, message: "Link fitur wajib diisi", result: null, error: true },
        { status: 400 }
      );
    }

    if (!ALL_FEATURE_LINKS.includes(link)) {
      return NextResponse.json(
        { noResult: true, message: "Fitur tidak ditemukan di sidebar", result: null, error: true },
        { status: 404 }
      );
    }

    await syncFeatureCatalog();

    const feature = await Feature.findOne({ link });
    if (!feature) {
      return NextResponse.json(
        { noResult: true, message: "Fitur tidak ditemukan", result: null, error: true },
        { status: 404 }
      );
    }

    const company = await Companie.findOne({ masterAccountId: auth.user.masterAccountId });
    if (!company) {
      return NextResponse.json(
        { noResult: true, message: "Company not found", result: null, error: true },
        { status: 404 }
      );
    }

    const rawRoleIds: unknown[] = Array.isArray(body.allowedRoleIds) ? body.allowedRoleIds : [];
    const requestedIds = rawRoleIds.map((id) => String(id)).filter((id) => /^[a-f\d]{24}$/i.test(id));
    const validRoles = requestedIds.length
      ? await Role.find({ _id: { $in: requestedIds }, companyId: company._id }, { _id: 1 }).lean()
      : [];
    const allowedRoleIds = validRoles.map((r: { _id: unknown }) => r._id);

    const isSuperAdminOnly = isAlwaysSuperAdminLink(link)
      ? true
      : Boolean(body.isSuperAdminOnly);

    const updated = await Feature.findByIdAndUpdate(
      feature._id,
      { isSuperAdminOnly, allowedRoleIds },
      { new: true }
    ).lean();

    return NextResponse.json({
      noResult: false,
      message: "Konfigurasi fitur tersimpan",
      result: updated,
      error: false,
    });
  } catch (error) {
    return NextResponse.json({ noResult: true, message: (error as Error).message, result: null, error: true });
  }
}
