
import styles from "./styles/LoginPage.module.css";
import errorStyles from "../shared/hooks/AuthErrors.module.css";
import { PasswordInput } from "../features/auth/components/PasswordInput";
import { useAuthErrors } from "../shared/hooks/useAuthErrors";
import { useNavigate } from "react-router";
import { PAGES } from "../app/routes/pages";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

function FirstLoginPage() {
  const navigate = useNavigate();
  
  const queryClient = useQueryClient();

  const [isPending, setIsPending] = useState(false);

  const {
    errorMessage,
    clearErrors,
    showError,
  } = useAuthErrors();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPending) return;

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

    setIsPending(true);

        try {
      // Здесь должен быть запрос на смену пароля с currentPassword и newPassword.

      await queryClient.invalidateQueries({
        queryKey: ["auth", "me"],
      });

      navigate(PAGES.dashboard);
    } catch (error) {
      if (!error.status) {
        showError("Network error. Check your connection.");
      } else if (error.status === 401) {
        showError("Incorrect current password.");
      } else {
        showError("Server error. Try again later.");
      }
    } finally {
      setIsPending(false);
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
            <span className={styles.heroTitleSecond}>
              All in one place.
            </span>
          </h1>
        </article>

        <article className={styles.footerArticle}>
          <p className={styles.footerText}>
            Less time keeping track. More time moving forward. Your
            assignments, conversations and next big ideas start <br />
            here.
          </p>
        </article>
      </div>

      <div className={styles.right}>
        <div className={styles.formContainer}>
          <article className={styles.headerArticle}>
            <p className={styles.eyebrow}>WELCOME TO YOUR WORKSPACE</p>
            <h2 className={styles.title}>Set up your password.</h2>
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
                required
              />

              <PasswordInput
                id="newPassword"
                name="newPassword"
                label="New Password"
                required
              />

              <PasswordInput
                id="confirmPassword"
                name="confirmPassword"
                label="Confirm New Password"
                required
              />

              {errorMessage && (
                <p className={errorStyles.errorText} role="alert">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isPending}
                className={styles.submitBtn}
              >
                <span>
                  {isPending ? "Changing password..." : "Change password"}
                </span>

                {!isPending && (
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
