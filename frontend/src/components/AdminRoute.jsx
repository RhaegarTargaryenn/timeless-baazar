import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from './icons';
import { Button, EmptyState, PageSkeleton } from './ui';
import { useAuth } from '../context/AuthContext';

/**
 * Gate the admin panel.
 *
 * Waits on both signals: Firebase restoring the session, and GET /api/me
 * answering whether this uid is an admin. Deciding on a half-known state would
 * bounce the client out of their own panel on every refresh — the same class of
 * bug that made the storefront's login feel broken.
 *
 * This only controls what renders. Every write is checked again by requireAdmin
 * on the server, so getting past this screen grants nothing on its own.
 */
const AdminRoute = ({ children }) => {
  const { isSignedIn, isAdmin, loading, profileLoading } = useAuth();
  const location = useLocation();

  if (loading) return <PageSkeleton />;

  if (!isSignedIn) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (profileLoading) return <PageSkeleton />;

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <EmptyState
          icon={<ShieldAlert className="w-10 h-10 icon-big" />}
          title="For the shop owner"
          message="Your account does not open the admin panel."
          action={<Button to="/">Back to the shop</Button>}
        />
      </div>
    );
  }

  return children;
};

export default AdminRoute;
