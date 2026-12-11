
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function ProtectedRoute({ allowedRoles }) {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="container text-center mt-5">
                <div className="spinner-border text-primary"></div>
                <p className="mt-3">Checking authentication...</p>
            </div>
        );
    }

    // Redirect unauthenticated users to login.
    if (!user) {
        return <Navigate to="/login" replace />;
    }

    // Restrict access when specific roles are required.
    if (
        allowedRoles &&
        !allowedRoles.includes(user.role)
    ) {
        const destination =
            user.role === 'SUPPLIER'
                ? '/supplier-dashboard'
                : '/dashboard';

        return <Navigate to={destination} replace />;
    }

    return <Outlet />;
}

export default ProtectedRoute;
