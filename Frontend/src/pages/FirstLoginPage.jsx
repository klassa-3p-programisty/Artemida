import styles from "./styles/LoginPage.module.css";
import errorStyles from "../shared/hooks/AuthErrors.module.css";

import { PasswordInput } from "../features/auth/components/PasswordInput";
import { useAuthErrors } from "../shared/hooks/useAuthErrors";
import {
  useSession,
  useChangePassword,
} from "../features/auth/hooks/useAuth";

import { useNavigate, useLocation } from "react-router";
import { PAGES } from "../app/routes/pages";

function FirstLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const { data: session } = useSession();

  const userName =
    session?.user?.name ?? location.state?.user?.name;

  const changePassword = useChangePassword();

  const { errorMessage, clearErrors, showError } = useAuthErrors();

const handleSubmit = async (e) => {
  e.preventDefault();

  if (changePassword.isPending) return;

  clearErrors();

  const formData = new FormData(e.currentTarget);

  const currentPassword = formData.get("currentPassword");
  const newPassword = formData.get("newPassword");
  const confirmPassword = formData.get("confirmPassword");

  if (newPassword !== confirmPassword) {
    showError("New passwords do not match.");
    return;
  }

  if (newPassword.length < 8) {
    showError("Password must contain at least 8 characters.");
    return;
  }

  if (currentPassword === newPassword) {
    showError("New password must be different from current password.");
    return;
  }

  try {
    await changePassword.mutateAsync({
      currentPassword,
      newPassword,
      confirmPassword,
    });

    navigate(PAGES.dashboard, { replace: true });
  } catch (error) {
    if (error.code === "BASIC_AUTH_REQUIRED") {
      showError("Development server authentication failed.");
    } else if (!error.status) {
      showError("Network error. Check your connection.");
    } else if (error.status === 401) {
      showError("Current password is incorrect.");
    } else if (error.status === 400) {
      showError("Password does not meet the requirements.");
    } else if (error.status === 429) {
      showError("Too many attempts. Try again later.");
    } else {
      showError("Server error. Try again later.");
    }
  }
};

  return (
    <section className={styles.wrapper}>
      <div className={styles.left}>
        <article className={styles.artLogo}>
          <div className={styles.logoBox} aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M1.66669 3.33331H7.50002C8.16306 3.33331 8.79895 3.59671 9.26779 4.06555C9.73663 4.53439 10 5.17027 10 5.83331V16.6666C10 16.2246 9.82443 15.8007 9.51186 15.4881C9.1993 15.1756 8.77538 15 8.33335 15H1.66669V3.33331Z"
                strokeWidth="1.66667"
                strokeLinecap="round"
                strokeLinejoin="round"
                stroke="#3F5121"
              />
              <path
                d="M18.3333 3.33331H12.5C11.837 3.33331 11.2011 3.59671 10.7322 4.06555C10.2634 4.53439 10 5.17027 10 5.83331V16.6666C10 16.2246 10.1756 15.8007 10.4882 15.4881C10.8007 15.1756 11.2246 15 11.6667 15H18.3333V3.33331Z"
                strokeWidth="1.66667"
                strokeLinecap="round"
                strokeLinejoin="round"
                stroke="#3F5121"
              />
            </svg>
          </div>

          <p className={styles.mainText}>ARTEMIDA</p>
        </article>

        <article className={styles.heroArticle}>
          <div className={styles.tagline}>
            <span className={styles.taglineLine} aria-hidden="true"></span>

            <p className={styles.taglineText}>
              A LITTLE MORE FOCUS. A LOT MORE POSSIBLE.
            </p>
          </div>

          <h1 className={styles.heroTitle}>
            Your school day.
            <br />
            <span className={styles.heroTitleSecond}>All in one place.</span>
          </h1>
        </article>

        <article className={styles.footerArticle}>
          <p className={styles.footerText}>
            Less time keeping track. More time moving forward. Your assignments,
            conversations and next big ideas start <br />
            here.
          </p>
        </article>
      </div>

      <div className={styles.right}>
        <div className={styles.formContainer}>
          <article className={styles.headerArticle}>
            <p className={styles.eyebrow}>WELCOME TO YOUR WORKSPACE</p>

            <h2 className={styles.title}>
              {userName ? `Welcome, ${userName}!` : "Welcome to Artemida!"}
            </h2>

            <p className={styles.subtitle}>
              Before continuing, you need to change your temporary password.
            </p>
          </article>

          <article className={styles.formArticle}>
            <form
              onSubmit={handleSubmit}
              onChange={clearErrors}
              className={styles.form}
              aria-label="Change password form"
            >
              <PasswordInput
                id="currentPassword"
                name="currentPassword"
                label="Current Password"
                autoComplete="current-password"
                required
              />

              <PasswordInput
                id="newPassword"
                name="newPassword"
                label="New Password"
                autoComplete="new-password"
                required
              />

              <PasswordInput
                id="confirmPassword"
                name="confirmPassword"
                label="Confirm New Password"
                autoComplete="new-password"
                required
              />

              {errorMessage && (
                <p className={errorStyles.errorText} role="alert">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={changePassword.isPending}
                className={styles.submitBtn}
              >
                <span>
                  {changePassword.isPending
                    ? "Changing password..."
                    : "Change password"}
                </span>

                {!changePassword.isPending && (
                  <span className={styles.arrowSlot} aria-hidden="true">
                    <svg
                      width="12"
                      height="11"
                      viewBox="0 0 12 11"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M0.675003 5.17505H11.175M6.675 9.67505L11.175 5.17505L6.675 0.675049"
                        strokeWidth="1.35"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        stroke="white"
                      />
                    </svg>
                  </span>
                )}
              </button>
            </form>
          </article>
        </div>
      </div>
    </section>
  );
}

export default FirstLoginPage;
