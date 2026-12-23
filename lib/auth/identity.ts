/* eslint-disable @typescript-eslint/no-explicit-any */
import mongoose from "mongoose";
import User from "@/models/User";

export const SUPERADMIN_ROLE_ID = 1;
export const USER_COLLECTION = "m_user";

export function isSuperAdminUser(user: any): boolean {
  if (!user) return false;
  const rawRoleId = user.role_id ?? user.roleId;
  if (rawRoleId !== undefined && rawRoleId !== null && rawRoleId !== "") {
    const value = String(rawRoleId).trim();
    if (/^[a-fA-F0-9]{24}$/.test(value)) {
      // ObjectId role reference: fall back to the legacy flag below
    } else {
      return Number(value) === SUPERADMIN_ROLE_ID;
    }
  }
  if (user.role_id !== undefined && user.role_id !== null) {
    return false;
  }
  if (user.isSuperAdmin === true) return true;
  return /^super[\s_-]*admin$/i.test(String(user.role || "").trim());
}

export function getUserRoleId(user: any): unknown {
  return user?.roleId ?? user?.role_id;
}

export async function findUserById(id: string): Promise<any> {
  if (!id) return null;
  if (mongoose.Types.ObjectId.isValid(id)) {
    try {
      const raw = await mongoose.connection
        .collection(USER_COLLECTION)
        .findOne({ _id: new mongoose.Types.ObjectId(id) });
      if (raw) return raw;
    } catch {
      // try the mongoose model below
    }
  }
  return User.findById(id).lean();
}

export async function findUserForLogin(email: string, md5Password: string): Promise<any> {
  try {
    const raw = await mongoose.connection
      .collection(USER_COLLECTION)
      .findOne({ email, password: md5Password });
    if (raw) return raw;
  } catch {
    // try the mongoose model below
  }
  return User.findOne({ email, password: md5Password }).lean();
}
