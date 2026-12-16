import { useEffect, useState } from "react";
import { Link } from "react-router";
import styles from "./styles/LoginPage.module.css";
import { AuthBrandPanel } from "../features/auth/components/AuthBrandPanel";
import { usePasswordRecovery } from "../features/auth/hooks/usePasswordRecovery";
import { PAGES } from "../app/routes/pages";

const DEFAULT_COOLDOWN_SECONDS = 30;

function PasswordRecoveryPage() {
  const recovery = usePasswordRecovery();

  const [login, setLogin] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [requestError, setRequestError] = useState(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const isBlocked = recovery.isPending || cooldown > 0;

  const handleChange = (e) => {
    setLogin(e.target.value);
    if (fieldError) setFieldError("");
    if (requestError && requestError !== "rate") setRequestError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isBlocked) return;

    const value = login.trim();
    if (!value) {
      setFieldError("Please enter your login.");
      return;
    }

    setRequestError(null);
    try {
      await recovery.mutateAsync(value);
    } catch (error) {
      if (error.status === 0) {
        setRequestError("network");
      } else if (error.status === 400) {
        setFieldError("We can't use this login. Check it and try again.");
      } else if (error.status === 429) {
        setRequestError("rate");
        setCooldown(error.retryAfter ?? DEFAULT_COOLDOWN_SECONDS);
      } else {
        setRequestError("server");
      }
    }
  };

  const requestErrorText = {
    network: "No connection. Check your internet and try again.",
    rate: cooldown > 0
      ? `Too many requests. Wait ${cooldown} s`
      : "Too many requests. You can try again now.",
    server: "Something went wrong on our side. Try again later.",
  }[requestError];

  const buttonLabel = recovery.isPending
    ? "Sending..."
    : cooldown > 0
      ? `Try again in ${cooldown} s`
      : "Send request";

  return (
    <section className={styles.wrapper}>
      <AuthBrandPanel />

      <div className={styles.right}>
        <div className={styles.formContainer}>
          {recovery.isSuccess ? (
            <>
              <article className={styles.headerArticle}>
                <p className={styles.eyebrow}>PASSWORD RECOVERY</p>
                <h2 className={styles.title}>Request sent.</h2>
                <p className={styles.subtitle} role="status">
                  If this login is registered, the administrator will
                  contact you soon.
                </p>
              </article>

              <div className={styles.forgotWrapper}>
                <Link to={PAGES.login} className={styles.forgotLink}>
                  Back to sign in
                </Link>
              </div>
            </>
          ) : (
            <>
              <article className={styles.headerArticle}>
                <p className={styles.eyebrow}>PASSWORD RECOVERY</p>
                <h2 className={styles.title}>Forgot your password?</h2>
                <p className={styles.subtitle}>
                  Enter your login and send a request. The administrator
                  will contact you and help you sign in again.
                </p>
              </article>

              <article className={styles.formArticle}>
                <form
                  onSubmit={handleSubmit}
                  className={styles.form}
                  aria-label="Password recovery request form"
                  noValidate
                >
                  <div className={styles.inputGroup}>
                    <label htmlFor="login" className={styles.label}>
                      Login
                    </label>
                    <div className={styles.inputWrapper}>
                      <span className={styles.iconSlot} aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M16.5 9H12L10.5 11.25H7.5L6 9H1.5" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" stroke="#8C9278" />
                          <path d="M4.125 3.75H13.875L16.5 9V13.5C16.5 13.8978 16.342 14.2794 16.0607 14.5607C15.7794 14.842 15.3978 15 15 15H3C2.60218 15 2.22064 14.842 1.93934 14.5607C1.65804 14.2794 1.5 13.8978 1.5 13.5V9L4.125 3.75Z" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" stroke="#8C9278" />
                        </svg>
                      </span>
                      <input
                        id="login"
                        name="login"
                        type="text"
                        value={login}
                        onChange={handleChange}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        aria-invalid={fieldError ? "true" : "false"}
                        aria-describedby={fieldError ? "login-error" : undefined}
                        className={`${styles.input} ${fieldError ? styles.inputError : ""}`}
                      />
                    </div>
                  </div>

                  {fieldError && (
                    <p id="login-error" className={styles.errorText} role="alert">
                      {fieldError}
                    </p>
                  )}

                  {requestErrorText && (
                    <p className={styles.errorText} role="alert">
                      {requestErrorText}
                    </p>
                  )}

                  <div className={styles.forgotWrapper}>
                    <Link to={PAGES.login} className={styles.forgotLink}>
                      Back to sign in
                    </Link>
                  </div>

                  <button
                    type="submit"
                    disabled={isBlocked}
                    className={styles.submitBtn}
                  >
                    <span>{buttonLabel}</span>
                    {!isBlocked && (
                      <span className={styles.arrowSlot} aria-hidden="true">
                        <svg width="12" height="11" viewBox="0 0 12 11" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M0.675003 5.17505H11.175M6.675 9.67505L11.175 5.17505L6.675 0.675049" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" stroke="white" />
                        </svg>
                      </span>
                    )}
                  </button>
                </form>
              </article>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default PasswordRecoveryPage;