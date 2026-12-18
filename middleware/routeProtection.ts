/**
 * ROUTE PROTECTION MIDDLEWARE - Server-side & Client-side Guards
 * Prevents unauthorized access at the application layer
 */

import { redirect } from 'next/navigation';
import { getUserRole } from './user';
import { canAccess } from '../utils/permissions';
import { type UserRole } from '../utils/roles';

interface RouteConfig {
  module: string;
  allowedRoles: UserRole[];
  publicPath?: boolean;
}

/**
 * Route configurations - define what each route requires
 */
export const ROUTE_CONFIG: Record<string, RouteConfig> = {
  '/dashboard': {
    module: 'dashboard',
    allowedRoles: ['superadmin', 'admin'],
  },
  '/inventory': {
    module: 'inventory',
    allowedRoles: ['superadmin', 'admin', 'staff'],
  },
  '/pos': {
    module: 'pos',
    allowedRoles: ['superadmin', 'admin', 'staff'],
  },
  '/analytics': {
    module: 'analytics',
    allowedRoles: ['superadmin', 'admin'],
  },
  '/finance': {
    module: 'finance',
    allowedRoles: ['superadmin', 'admin'],
  },
  '/reports': {
    module: 'reports',
    allowedRoles: ['superadmin', 'admin'],
  },
  '/users': {
    module: 'users',
    allowedRoles: ['superadmin'],
  },
  '/settings': {
    module: 'settings',
    allowedRoles: ['superadmin'],
  },
  '/audit': {
    module: 'audit',
    allowedRoles: ['superadmin', 'admin'],
  },
  '/crm': {
    module: 'crm',
    allowedRoles: ['superadmin', 'admin', 'staff'],
  },
  '/public/client': {
    module: 'public_client_portal',
    allowedRoles: ['client'],
    publicPath: true,
  },
  '/public/vendor': {
    module: 'public_vendor_portal',
    allowedRoles: ['vendor'],
    publicPath: true,
  },
};

/**
 * Check if user has access to a route
 * Server-side check for API routes and SSR
 */
export const checkRouteAccess = async (
  userUid: string | null | undefined,
  routePath: string
): Promise<boolean> => {
  if (!userUid) return false;

  const config = ROUTE_CONFIG[routePath];
  if (!config) return true; // Unknown route - allow

  const userRole = await getUserRole(userUid);
  return canAccess(userRole as UserRole, config.module);
};

/**
 * Redirect unauthorized users
 * Use in page.tsx for protection
 */
export const enforceRouteAccess = async (
  userUid: string | null | undefined,
  routePath: string,
  loginUrl = '/login'
): Promise<void> => {
  // Check if user is authenticated
  if (!userUid) {
    redirect(loginUrl);
  }

  // Check route access
  const hasAccess = await checkRouteAccess(userUid, routePath);
  if (!hasAccess) {
    redirect('/unauthorized');
  }
};

/**
 * Get available routes for a user based on their role
 */
export const getAvailableRoutes = (userRole: UserRole | null | undefined): string[] => {
  if (!userRole) return [];

  return Object.entries(ROUTE_CONFIG)
    .filter(([, config]) => config.allowedRoles.includes(userRole))
    .map(([path]) => path);
};

/**
 * Build navigation menu based on user role
 */
export const getNavigationItems = (
  userRole: UserRole | null | undefined
): Array<{ path: string; label: string; icon?: string }> => {
  const items: Record<string, { label: string; icon: string }> = {
    '/dashboard': { label: 'Dashboard', icon: 'home' },
    '/inventory': { label: 'Inventory', icon: 'box' },
    '/pos': { label: 'POS', icon: 'credit-card' },
    '/analytics': { label: 'Analytics', icon: 'bar-chart-2' },
    '/finance': { label: 'Finance', icon: 'dollar-sign' },
    '/reports': { label: 'Reports', icon: 'file-text' },
    '/users': { label: 'Users', icon: 'users' },
    '/settings': { label: 'Settings', icon: 'settings' },
    '/audit': { label: 'Audit Logs', icon: 'shield' },
    '/crm': { label: 'CRM', icon: 'user-check' },
    '/public/client': { label: 'Client Portal', icon: 'shopping-cart' },
    '/public/vendor': { label: 'Vendor Portal', icon: 'truck' },
  };

  const availableRoutes = getAvailableRoutes(userRole);

  return availableRoutes.flatMap(path => {
    const item = items[path];
    if (!item) return [];

    return [{ path, ...item }];
  });
};
