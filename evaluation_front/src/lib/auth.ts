export interface UserProfile {
  id: number;
  username: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  first_name_km: string | null;
  last_name_km: string | null;
  full_name: string;
  full_name_km: string;
  employee_code: string | null;
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null;
  date_of_birth: string | null;
  phone: string | null;
  user_type: 'STAFF' | 'STUDENT' | 'TEACHER' | 'EXTERNAL';
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'TERMINATED';
  language: string;
  timezone: string;
  is_staff: boolean;
  is_superuser: boolean;
  roles: string[];
  department?: string;
  position?: string;
  manager?: { id: number; name: string; email: string } | null;
  avatar_url: string;
  date_joined: string;
  last_login: string | null;
}

export interface UserIdentity {
  username?: string | null;
  full_name?: string | null;
  user_type?: string | null;
  is_staff?: boolean;
  is_superuser?: boolean;
  roles?: string[] | null;
}

export function getUserDisplayName(user: UserIdentity | null | undefined): string {
  return user?.full_name?.trim() || user?.username?.trim() || "Account";
}

export function hasAdministrativeRole(user: UserIdentity | null | undefined): boolean {
  const roles = user?.roles || [];
  return Boolean(
    user?.is_superuser ||
      user?.is_staff ||
      roles.includes("ADMIN") ||
      roles.includes("SUPER_ADMIN") ||
      roles.includes("HR_ADMIN")
  );
}

export function getUserRoleLabel(
  user: UserIdentity | null | undefined,
  locale: "en" | "km" = "en"
): string {
  const roles = user?.roles || [];
  if (hasAdministrativeRole(user)) {
    return locale === "km" ? "អ្នកគ្រប់គ្រង" : "Admin";
  }
  if (user?.user_type === "TEACHER" || roles.includes("TEACHER")) {
    return locale === "km" ? "គ្រូបង្រៀន" : "Teacher";
  }
  return locale === "km" ? "សិស្សនិស្សិត" : "Student";
}

export interface AuthSession {
  user: UserProfile | null;
  isAuthenticated: boolean;
}
