/**
 * ROUTE PROTECTION HOOK - Client-side Route Guards
 * Use in React components to enforce role-based access
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getUserRole } from '../services/user';
import { canAccess } from '../utils/permissions';
import { type UserRole } from '../utils/roles';

interface ProtectedRouteOptions {
  module: string;
  redirectTo?: string;
  onUnauthorized?: () => void;
}

/**
 * Hook for protecting routes
 * Use at the top of a page component
 */
export const useProtectedRoute = (options: ProtectedRouteOptions) => {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const { module, redirectTo = '/unauthorized', onUnauthorized } = options;

  useEffect(() => {
    const checkAccess = async () => {
      try {
        // Get current user ID from Firebase
        const { getAuth } = await import('firebase/auth');
        const auth = getAuth();
        const user = auth.currentUser;

        if (!user) {
          router.push('/login');
          return;
        }

        // Get user role
        const role = await getUserRole(user.uid);
        setUserRole(role);

        // Check module access
        if (canAccess(role, module)) {
          setAuthorized(true);
        } else {
          if (onUnauthorized) onUnauthorized();
          router.push(redirectTo);
        }
      } catch (error) {
        console.error('Error checking route access:', error);
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };

    checkAccess();
  }, [module, redirectTo, onUnauthorized, router]);

  return {
    authorized,
    loading,
    userRole,
  };
};

/**
 * Hook for conditional rendering based on role
 */
export const useCanAccess = (module: string) => {
  const [canAccess_, setCanAccess] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        const { getAuth } = await import('firebase/auth');
        const auth = getAuth();
        const user = auth.currentUser;

        if (user) {
          const role = await getUserRole(user.uid);
          setCanAccess(canAccess(role, module));
        }
      } catch (error) {
        console.error('Error checking access:', error);
      } finally {
        setLoading(false);
      }
    };

    checkAccess();
  }, [module]);

  return { canAccess: canAccess_, loading };
};

/**
 * Hook to get current user's role
 */
export const useUserRole = () => {
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const getRole = async () => {
      try {
        const { getAuth } = await import('firebase/auth');
        const auth = getAuth();
        const user = auth.currentUser;

        if (user) {
          const userRole = await getUserRole(user.uid);
          setRole(userRole);
        }
      } catch (error) {
        console.error('Error getting user role:', error);
      } finally {
        setLoading(false);
      }
    };

    getRole();
  }, []);

  return { role, loading };
};
