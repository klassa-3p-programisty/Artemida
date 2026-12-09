import { Navigate, Outlet } from 'react-router';
import { UseSession as useSession } from '../../features/auth/hooks/useAuth';
import { messages } from '../../i18n';
import { PAGES } from './pages';

// Define roles allowed to access the dashboard.
const ALLOWED_ROLES = ['STUDENT', 'TEACHER', 'ADMIN'];

// Protect dashboard routes using the shared authentication session.
export default function DashboardRoute() {
    const { data, isPending, isError } = useSession();

    const text = messages.dashboardSession;
    const session = data?.data;

    // Display the loading state while restoring the session.
    if (isPending) {
        return <main role="status">{text.loading}</main>;
    }

    // Redirect users without a confirmed session.
    if (isError || !session) {
        return <Navigate to={PAGES.login} replace />;
    }

    // Block dashboard access until the password is changed.
    if(session.mustChangePassword !== false){
        return <main>{text.passwordChangeRequired}</main>;
    };

    // reject unsupported roles or missing user profiles.
    if(!session.user || !ALLOWED_ROLES.includes(session.role)){
       return <main>{text.unsupportedRole}</main> 
    };

    // Provide the authenticated session to nested dashboard routes.
    return <Outlet context={ session } />;
};