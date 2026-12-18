export const ROLES = {
  SUPER_ADMIN: "superadmin",
  ADMIN: "admin",
  VP: "vp",
  HR_MANAGER: "hr_manager",
  EMPLOYEE: "employee",
  CLIENT: "client",
  VENDOR: "vendor",
  MANAGER: "manager",
  WAREHOUSE: "warehouse",
  STAFF: "staff",
  PENDING: "pending",
  GUEST: "guest",
};

export const ACCESS_STATUS = {
  ACTIVE: "active",
  PENDING_APPROVAL: "pending_approval",
  REJECTED: "rejected",
  LOCKED: "locked",
};

export function normalizeRole(role) {
  const normalized = String(role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

  switch (normalized) {
    case "superadmin":
    case "super_admin":
    case "super-admin":
      return ROLES.SUPER_ADMIN;
    case "admin":
      return ROLES.ADMIN;
    case "vp":
    case "vicepresident":
    case "vice_president":
    case "vice-president":
      return ROLES.VP;
    case "hrmanager":
    case "hr_manager":
    case "hr-manager":
    case "humanresources":
    case "human_resources":
    case "human-resources":
      return ROLES.HR_MANAGER;
    case "employee":
      return ROLES.EMPLOYEE;
    case "client":
      return ROLES.CLIENT;
    case "vendor":
      return ROLES.VENDOR;
    case "manager":
      return ROLES.MANAGER;
    case "warehouse":
      return ROLES.WAREHOUSE;
    case "staff":
      return ROLES.STAFF;
    case "pending":
      return ROLES.PENDING;
    case "guest":
      return ROLES.GUEST;
    default:
      return normalized;
  }
}

export function normalizeAccessStatus(status) {
  return String(status || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

export const REQUEST_TYPES = {
  ACCOUNT_ACCESS: "account_access",
  PRIVILEGED_ACCESS: "privileged_access",
  SYSTEM_UPDATE: "system_update",
  CODE_CHANGE: "code_change",
};

export const PRIVILEGED_PERMISSIONS = {
  MANAGE_ROLES: "manage_roles",
  APPROVE_ACCESS_REQUESTS: "approve_access_requests",
  MANAGE_SYSTEM_UPDATES: "manage_system_updates",
  MANAGE_CODE_CHANGES: "manage_code_changes",
  ACCESS_ADMIN_CONSOLE: "access_admin_console",
  ACCESS_BILLING_PAYMENTS: "access_billing_payments",
};

const rolePermissions = {
  [ROLES.SUPER_ADMIN]: [
    PRIVILEGED_PERMISSIONS.MANAGE_ROLES,
    PRIVILEGED_PERMISSIONS.APPROVE_ACCESS_REQUESTS,
    PRIVILEGED_PERMISSIONS.MANAGE_SYSTEM_UPDATES,
    PRIVILEGED_PERMISSIONS.MANAGE_CODE_CHANGES,
    PRIVILEGED_PERMISSIONS.ACCESS_ADMIN_CONSOLE,
    PRIVILEGED_PERMISSIONS.ACCESS_BILLING_PAYMENTS,
    "access_billing",
    "manage_inventory",
    "view_usage",
    "manage_extensions",
    "manage_admin_setup",
    "manage_employees",
    "manage_clients",
    "manage_vendors",
  ],
  [ROLES.ADMIN]: [
    PRIVILEGED_PERMISSIONS.ACCESS_BILLING_PAYMENTS,
    "access_billing",
    "manage_inventory",
    "view_usage",
    "manage_employees",
    "manage_clients",
    "manage_vendors",
  ],
  [ROLES.VP]: [
    PRIVILEGED_PERMISSIONS.APPROVE_ACCESS_REQUESTS,
    PRIVILEGED_PERMISSIONS.ACCESS_BILLING_PAYMENTS,
    "access_billing",
    "manage_vendors",
    "view_usage",
    "manage_finance",
    "approve_budget_requests",
  ],
  [ROLES.HR_MANAGER]: [
    "manage_employees",
    "manage_payroll",
    "view_employee_records",
    "view_usage",
  ],
  [ROLES.EMPLOYEE]: [
    "view_usage",
  ],
  [ROLES.CLIENT]: [],
  [ROLES.VENDOR]: [],
  [ROLES.MANAGER]: [
    "manage_inventory",
    "view_usage",
  ],
  [ROLES.WAREHOUSE]: [
    "manage_inventory",
  ],
  [ROLES.STAFF]: [],
  [ROLES.PENDING]: [],
  [ROLES.GUEST]: [],
};

export const REQUESTABLE_ROLES = [
  ROLES.EMPLOYEE,
  ROLES.CLIENT,
  ROLES.VENDOR,
  ROLES.WAREHOUSE,
  ROLES.MANAGER,
  ROLES.STAFF,
  ROLES.VP,
  ROLES.HR_MANAGER,
];

export const REQUESTABLE_PRIVILEGES = [
  {
    id: PRIVILEGED_PERMISSIONS.MANAGE_SYSTEM_UPDATES,
    label: "System updates",
    description: "Enable modules and change operational system settings.",
  },
  {
    id: PRIVILEGED_PERMISSIONS.MANAGE_CODE_CHANGES,
    label: "Code changes",
    description: "Request authorization for software and code-level changes.",
  },
  {
    id: PRIVILEGED_PERMISSIONS.ACCESS_ADMIN_CONSOLE,
    label: "Admin console",
    description: "Request secure access to the admin console and approvals workflow.",
  },
  {
    id: PRIVILEGED_PERMISSIONS.ACCESS_BILLING_PAYMENTS,
    label: "Billing and payments",
    description: "Request access to create invoices and process payments.",
  },
];

export const ROLE_HIERARCHY_LIMITS = {
  MAX_ADMINS: 5,
  MAX_SUPER_ADMINS: 1,
};

export const ESCALATION_TRIGGER_ACTIONS = [
  "assign_admin_role",
  "assign_super_admin_role",
  "revoke_admin_role",
  "revoke_super_admin_role",
  "lock_user",
  "unlock_user",
  "exceed_admin_limit",
];

export function getRoleLabel(role) {
  return String(role || "")
    .split("_")
    .filter(Boolean)
    .map((segment) => segment[0].toUpperCase() + segment.slice(1))
    .join(" ");
}

export function getEffectivePermissions(user) {
  if (!user) {
    return new Set();
  }

  const basePermissions = rolePermissions[normalizeRole(user.role)] || [];
  const approvedPermissions = Array.isArray(user.approvedPermissions)
    ? user.approvedPermissions
    : [];

  return new Set([...basePermissions, ...approvedPermissions]);
}

export const PRIMARY_SUPER_ADMIN_EMAIL =
  process?.env?.NEXT_PUBLIC_PRIMARY_SUPER_ADMIN_EMAIL?.toLowerCase?.() ||
  "sanjayputta0304@gmail.com";

export function hasPermission(user, permission) {
  return getEffectivePermissions(user).has(permission);
}

export function isSuperAdmin(user) {
  return normalizeRole(user?.role) === ROLES.SUPER_ADMIN;
}

export function isAdmin(user) {
  return normalizeRole(user?.role) === ROLES.ADMIN;
}

export function isEmployee(user) {
  return normalizeRole(user?.role) === ROLES.EMPLOYEE;
}

export function isClient(user) {
  return normalizeRole(user?.role) === ROLES.CLIENT;
}

export function isVendor(user) {
  return normalizeRole(user?.role) === ROLES.VENDOR;
}

export function isPrimarySuperAdmin(user) {
  if (!isSuperAdmin(user)) {
    return false;
  }

  const normalizedEmail = String(user?.email || "").toLowerCase();
  return (
    user?.primarySuperAdmin === true ||
    normalizedEmail === PRIMARY_SUPER_ADMIN_EMAIL
  );
}

export function isProtectedAccount(user) {
  const normalizedEmail = String(user?.email || "").toLowerCase();
  return (
    user?.protectedAccount === true ||
    normalizedEmail === PRIMARY_SUPER_ADMIN_EMAIL
  );
}

export function canAssignAdminRoles(user) {
  return isPrimarySuperAdmin(user);
}

export function canModifyUserRole(actor, target, nextRole) {
  if (!actor || !target || !nextRole) {
    return false;
  }

  if (actor.uid === target.id) {
    return false;
  }

  if (isProtectedAccount(target)) {
    return false;
  }

  if (nextRole === ROLES.SUPER_ADMIN || nextRole === ROLES.ADMIN) {
    return canAssignAdminRoles(actor);
  }

  return isPrimarySuperAdmin(actor);
}

export function canLockUser(actor, target) {
  if (!isPrimarySuperAdmin(actor) || !target) {
    return false;
  }

  if (actor.uid === target.id) {
    return false;
  }

  return !isProtectedAccount(target);
}

export function canAccessAdminConsole(user) {
  if (!user) {
    return false;
  }

  if (isSuperAdmin(user) || isAdmin(user)) {
    return true;
  }

  return hasPermission(user, PRIVILEGED_PERMISSIONS.ACCESS_ADMIN_CONSOLE) ||
    hasPermission(user, PRIVILEGED_PERMISSIONS.MANAGE_SYSTEM_UPDATES) ||
    hasPermission(user, PRIVILEGED_PERMISSIONS.MANAGE_CODE_CHANGES) ||
    hasPermission(user, PRIVILEGED_PERMISSIONS.APPROVE_ACCESS_REQUESTS) ||
    hasPermission(user, PRIVILEGED_PERMISSIONS.MANAGE_ROLES);
}

export function canManageSensitiveAdminData(user) {
  return isSuperAdmin(user) || hasPermission(user, PRIVILEGED_PERMISSIONS.MANAGE_CODE_CHANGES);
}

export function canAccessBillingPayments(user) {
  if (!user) {
    return false;
  }

  return (
    isSuperAdmin(user) ||
    isAdmin(user) ||
    hasPermission(user, PRIVILEGED_PERMISSIONS.ACCESS_BILLING_PAYMENTS)
  );
}

export function isSameCompany(user, resourceCompanyId) {
  return (
    user &&
    typeof resourceCompanyId !== 'undefined' &&
    String(user.companyId || "").trim() === String(resourceCompanyId || "").trim()
  );
}

export function canManageCompanyResources(user) {
  return isSuperAdmin(user) || isAdmin(user);
}

export function canManageEmployeeData(user) {
  return (
    isSuperAdmin(user) ||
    isAdmin(user) ||
    normalizeRole(user?.role) === ROLES.HR_MANAGER
  );
}

export function canManageClientData(user) {
  return isSuperAdmin(user) || isAdmin(user);
}

export function canManageVendorData(user) {
  return isSuperAdmin(user) || isAdmin(user);
}


export function createPendingAccessProfile({
  email,
  phone,
  requestedRole,
  hierarchyNote,
}) {
  const timestamp = new Date().toISOString();

  return {
    email: String(email || "").toLowerCase(),
    phone: phone?.trim?.() || "",
    role: ROLES.PENDING,
    requestedRole,
    accessStatus: ACCESS_STATUS.PENDING_APPROVAL,
    hierarchyNote: hierarchyNote?.trim?.() || "",
    approvedPermissions: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function deriveOrganizationKey({
  email,
  organizationName,
  companyName,
} = {}) {
  const emailDomain = String(email || "")
    .toLowerCase()
    .split("@")[1]
    ?.trim();
  const source =
    String(organizationName || companyName || emailDomain || "independent").trim() ||
    "independent";

  return source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "independent";
}

export function deriveOrganizationName({
  email,
  organizationName,
  companyName,
} = {}) {
  const emailDomain = String(email || "")
    .toLowerCase()
    .split("@")[1]
    ?.trim();

  return (
    String(organizationName || companyName || emailDomain || "Independent").trim() ||
    "Independent"
  );
}

export function getLockoutMessage(user, organizationControl) {
  if (organizationControl?.isLocked) {
    return (
      organizationControl.lockReason ||
      `Your organization ${organizationControl.organizationName || ""} is locked from this software.`
    );
  }

  return (
    user?.lockReason ||
    "Your account has been locked by the system administrator."
  );
}

export const ROLE_VALIDATORS = {
  async validateRoleAssignment(users, targetUser, newRole) {
    if (newRole === ROLES.ADMIN) {
      const adminCount = users.filter((u) => u.role === ROLES.ADMIN).length;
      const isCurrentlyAdmin = targetUser?.role === ROLES.ADMIN;

      if (!isCurrentlyAdmin && adminCount >= ROLE_HIERARCHY_LIMITS.MAX_ADMINS) {
        return {
          valid: false,
          error: `Cannot exceed maximum Admin limit of ${ROLE_HIERARCHY_LIMITS.MAX_ADMINS}`,
          currentCount: adminCount,
          limit: ROLE_HIERARCHY_LIMITS.MAX_ADMINS,
        };
      }
    }

    if (newRole === ROLES.SUPER_ADMIN) {
      const superAdminCount = users.filter((u) => u.role === ROLES.SUPER_ADMIN)
        .length;
      const isCurrentlySuperAdmin = targetUser?.role === ROLES.SUPER_ADMIN;

      if (!isCurrentlySuperAdmin && superAdminCount >= ROLE_HIERARCHY_LIMITS.MAX_SUPER_ADMINS) {
        return {
          valid: false,
          error: `Cannot exceed maximum Super Admin limit of ${ROLE_HIERARCHY_LIMITS.MAX_SUPER_ADMINS}. System can only have one Super Admin.`,
          currentCount: superAdminCount,
          limit: ROLE_HIERARCHY_LIMITS.MAX_SUPER_ADMINS,
        };
      }
    }

    return { valid: true };
  },

  getAdminCount(users) {
    return users.filter((u) => u.role === ROLES.ADMIN).length;
  },

  getSuperAdminCount(users) {
    return users.filter((u) => u.role === ROLES.SUPER_ADMIN).length;
  },

  canAddMoreAdmins(users) {
    const adminCount = this.getAdminCount(users);
    return adminCount < ROLE_HIERARCHY_LIMITS.MAX_ADMINS;
  },

  getAdminCapacityMessage(users) {
    const adminCount = this.getAdminCount(users);
    const remaining = ROLE_HIERARCHY_LIMITS.MAX_ADMINS - adminCount;

    if (remaining <= 0) {
      return `Maximum admin limit (${ROLE_HIERARCHY_LIMITS.MAX_ADMINS}) reached.`;
    }

    return `${remaining} admin slot(s) available.`;
  },
};
