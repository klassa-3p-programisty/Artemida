import { useSession, useLogout } from "../features/auth/hooks/useAuth";

export default function DashboardPage() {
  const { data: session } = useSession();
  const logout = useLogout();

  const role = session?.role ?? session?.user?.role;

  return (
    <main>
      <h1>Artemida</h1>
      <p>You succesfully authorized</p>
      <p>Your role: {role}</p>

      <button
        onClick={() => logout.mutate()}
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