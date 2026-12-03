import { ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { EmptyState } from '@/components/ui';

export function RoleGuard({ allowedRoles = [], children }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <div className="py-10">
        <EmptyState
          icon={ShieldAlert}
          title="You don't have access to this page"
          description="This area is reserved for placement officers or platform administrators."
          actionLabel="Back to Dashboard"
          onAction={() => navigate('/dashboard')}
        />
      </div>
    );
  }

  return children;
}
