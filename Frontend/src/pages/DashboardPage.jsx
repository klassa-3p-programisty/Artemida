import { useNavigate } from "react-router";

import { useSession, useLogout } from "../features/auth/hooks/useAuth";
import { PAGES } from "../app/routes/pages";

export default function DashboardPage() {
const { data: session } = useSession();
const logout = useLogout();
const navigate = useNavigate();

const role = session?.role ?? session?.user?.role;

function handleLogout() {
logout.mutate(undefined, {
onSuccess: () => {
navigate(PAGES.login, { replace: true });
},
});
}

return (
<main>
<h1>Artemida</h1>
<p>You successfully authorized</p>
<p>Your role: {role}</p>

  <button
    onClick={handleLogout}
    disabled={logout.isPending}
  >
    {logout.isPending ? "Logging out..." : "Log out"}
  </button>

  {logout.isError && (
    <p>Failed to end the session on the server. Try again.</p>
  )}
</main>
);
}