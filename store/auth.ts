import { create } from 'zustand'
import { persist, devtools } from 'zustand/middleware'

interface AuthData {
  email: string;
  loggedIn: boolean;
  name: string;
  companyName: string;
  roleId: string;
  masterAccountId: string;
  pages: Record<string, string[]>;
  featureLinks: string[];
  isSuperAdmin: boolean;
  locationId: string;
  userId: string;
  companyId: string;
  id?: string;
  roleDetail: {
    page: string[];
    permission: string;
  };
}

const useAuth = create<Auth>()(
  devtools(
    persist(
      (set) => ({
        login: (r: AuthData) => {
          set(() => ({
            ...r
          }))
        },

        logout: () => set(() => ({
          loggedIn: false,
          email: '',
          name: '',
          companyName: '',
          roleId: '',
          masterAccountId: '',
          locationId: '',
          pages: {},
          featureLinks: [],
          isSuperAdmin: false,
          _hasHydrated: false,
          userId: '',
          companyId: '',
          roleDetail: { page: [], permission: '' },
        })),

        setAccess: (access: { pages: Record<string, string[]>; featureLinks: string[]; isSuperAdmin?: boolean }) => set(() => ({
          pages: access.pages,
          featureLinks: access.featureLinks,
          ...(typeof access.isSuperAdmin === "boolean" ? { isSuperAdmin: access.isSuperAdmin } : {}),
        })),

        setLocationId: (locationId: string) => set(() => ({ locationId })),

        email: '',
        loggedIn: false,
        locationId: '',
        name: '',
        companyName: '',
        roleId: '',
        masterAccountId: '',
        pages: {},
        featureLinks: [],
        isSuperAdmin: false,
        _hasHydrated: false,
        userId: '',
        companyId: '',
        roleDetail: { page: [], permission: '' },
      }),
      {
        name: 'auth-storage',
        onRehydrateStorage: () => (state) => {
          if (state) state._hasHydrated = true
        },
      }
    )
  )
)


type Auth = AuthData & {
  _hasHydrated: boolean;
  login: (r: AuthData) => void;
  logout: () => void;
  setAccess: (access: { pages: Record<string, string[]>; featureLinks: string[]; isSuperAdmin?: boolean }) => void;
  setLocationId: (locationId: string) => void;
}

export default useAuth;
