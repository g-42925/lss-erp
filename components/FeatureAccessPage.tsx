"use client"

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useEffect, useState } from "react"
import withAuth from "@/hofs/withAuth"
import useAuth from "@/store/auth"

interface FeatureItem {
  _id: string
  name: string
  link: string
  isSuperAdminOnly: boolean
  allowedRoleIds: string[]
}

interface FeatureGroup {
  _id: string
  features: FeatureItem[]
}

interface RoleItem {
  _id: string
  name: string
}

const ALWAYS_SUPERADMIN = new Set([
  "/users",
  "/roles",
  "/users/features",
  "/access",
  "/products/location",
])

function FeatureAccessView({ title = "Feature Access" }: { title?: string }) {
  const masterAccountId = useAuth((state) => state.masterAccountId)
  const hasHydrated = useAuth((state) => state._hasHydrated)

  const [groups, setGroups] = useState<FeatureGroup[]>([])
  const [roles, setRoles] = useState<RoleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [savingLink, setSavingLink] = useState<string | null>(null)
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null)

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }, [])

  useEffect(() => {
    if (!hasHydrated) return
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setLoadError("")
      try {
        const [featuresRes, rolesRes] = await Promise.all([
          fetch("/api/web/features", { cache: "no-store" }),
          fetch(`/api/web/roles?id=${encodeURIComponent(masterAccountId || "")}`, { cache: "no-store" }),
        ])
        const featuresJson = await featuresRes.json()
        const rolesJson = await rolesRes.json()
        if (cancelled) return
        if (!featuresRes.ok || featuresJson.error) {
          setLoadError(featuresJson.message || "Gagal memuat fitur.")
          return
        }
        setGroups(featuresJson.result || [])
        setRoles(Array.isArray(rolesJson.result) ? rolesJson.result : [])
      } catch (e) {
        if (!cancelled) setLoadError((e as Error).message || "Gagal memuat data.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [hasHydrated, masterAccountId])

  const updateFeatureLocal = (link: string, patch: Partial<FeatureItem>) => {
    setGroups((prev) =>
      prev.map((group) => ({
        ...group,
        features: group.features.map((f) => (f.link === link ? { ...f, ...patch } : f)),
      }))
    )
  }

  const saveFeature = async (feature: FeatureItem, patch: Partial<FeatureItem>) => {
    const previous = {
      isSuperAdminOnly: feature.isSuperAdminOnly,
      allowedRoleIds: feature.allowedRoleIds,
    }
    const next = { ...feature, ...patch }
    updateFeatureLocal(feature.link, patch)
    setSavingLink(feature.link)
    try {
      const res = await fetch("/api/web/features", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          link: feature.link,
          isSuperAdminOnly: next.isSuperAdminOnly,
          allowedRoleIds: next.allowedRoleIds,
        }),
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        updateFeatureLocal(feature.link, previous)
        showToast(json.message || "Gagal menyimpan konfigurasi.", "error")
        return
      }
      updateFeatureLocal(feature.link, {
        isSuperAdminOnly: Boolean(json.result?.isSuperAdminOnly),
        allowedRoleIds: (json.result?.allowedRoleIds || []).map(String),
      })
      showToast("Konfigurasi fitur tersimpan", "success")
    } catch (e) {
      updateFeatureLocal(feature.link, previous)
      showToast((e as Error).message || "Gagal menyimpan konfigurasi.", "error")
    } finally {
      setSavingLink(null)
    }
  }

  const toggleRole = (feature: FeatureItem, roleId: string) => {
    if (feature.isSuperAdminOnly) return
    const current = feature.allowedRoleIds.map(String)
    let next: string[]
    if (current.length === 0) {
      next = [roleId]
    } else if (current.includes(roleId)) {
      next = current.filter((id) => id !== roleId)
    } else {
      next = [...current, roleId]
    }
    saveFeature(feature, { allowedRoleIds: next })
  }

  const allowAllRoles = (feature: FeatureItem) => {
    if (feature.isSuperAdminOnly || feature.allowedRoleIds.length === 0) return
    saveFeature(feature, { allowedRoleIds: [] })
  }

  const toggleSuperAdminOnly = (feature: FeatureItem) => {
    if (ALWAYS_SUPERADMIN.has(feature.link)) return
    saveFeature(feature, { isSuperAdminOnly: !feature.isSuperAdminOnly })
  }

  return (
    <div className="h-full p-3 md:p-6 flex flex-col gap-3">
      {toast && (
        <div className={`toast toast-end z-50`}>
          <div className={`alert ${toast.type === "error" ? "alert-error" : "alert-success"} shadow-lg`}>
            <span className="text-white">{toast.message}</span>
          </div>
        </div>
      )}

      <span className="text-2xl font-bold text-gray-800">{title}</span>

      <div className="bg-white border-t-4 border-blue-900 rounded-lg shadow-lg flex flex-col p-4 md:p-6 gap-4">
        <p className="text-sm text-gray-600">
          Atur halaman yang hanya bisa diakses superadmin atau hanya untuk role tertentu.
          Superadmin selalu bisa mengakses semua halaman. Jika tidak ada role yang dipilih,
          halaman mengikuti izin role pada menu Roles.
        </p>
        {loading ? (
          <div className="flex justify-center p-10">
            <span className="loading loading-spinner loading-lg text-primary" />
          </div>
        ) : loadError ? (
          <div className="alert alert-error">
            <span className="text-white">{loadError}</span>
          </div>
        ) : groups.length === 0 ? (
          <div className="text-center text-gray-500 py-10">Belum ada fitur.</div>
        ) : (
          <div className="flex flex-col gap-6">
            {groups.map((group) => (
              <div key={group._id} className="flex flex-col gap-2">
                <h2 className="text-lg font-semibold text-gray-700">{group._id}</h2>
                <div className="flex flex-col divide-y divide-gray-200 border border-gray-200 rounded-lg">
                  {group.features.map((feature) => {
                    const locked = ALWAYS_SUPERADMIN.has(feature.link)
                    const isSaving = savingLink === feature.link
                    const allowAll = feature.allowedRoleIds.length === 0
                    return (
                      <div
                        key={feature._id}
                        className="flex flex-col sm:flex-row sm:items-center gap-3 p-3"
                      >
                        <div className="sm:w-56 flex-shrink-0">
                          <div className="font-medium text-blue-900">{feature.name}</div>
                          <div className="text-xs text-gray-500 break-all">{feature.link}</div>
                        </div>

                        <label className="flex items-center gap-2 cursor-pointer select-none sm:w-48 flex-shrink-0">
                          <input
                            type="checkbox"
                            className="toggle toggle-error toggle-sm"
                            checked={feature.isSuperAdminOnly}
                            disabled={locked || isSaving}
                            onChange={() => toggleSuperAdminOnly(feature)}
                          />
                          <span className="text-sm text-gray-700">
                            Superadmin only
                          </span>
                        </label>

                        <div className="flex flex-wrap items-center gap-2 flex-1">
                          {feature.isSuperAdminOnly ? (
                            <span className="text-sm text-gray-500 italic">Hanya superadmin</span>
                          ) : (
                            <>
                              {!allowAll && (
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => allowAllRoles(feature)}
                                  className="btn btn-xs btn-ghost"
                                >
                                  Semua role
                                </button>
                              )}
                              {roles.map((role) => {
                                const active = !allowAll && feature.allowedRoleIds.map(String).includes(role._id)
                                return (
                                  <button
                                    key={role._id}
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => toggleRole(feature, role._id)}
                                    className={`btn btn-xs ${active ? "btn-info" : "btn-outline"}`}
                                  >
                                    {role.name}
                                  </button>
                                )
                              })}
                              {allowAll && (
                                <span className="text-xs text-gray-500 italic">Semua role (default)</span>
                              )}
                            </>
                          )}
                          {isSaving && (
                            <span className="loading loading-spinner loading-xs text-primary" />
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default withAuth(FeatureAccessView)
