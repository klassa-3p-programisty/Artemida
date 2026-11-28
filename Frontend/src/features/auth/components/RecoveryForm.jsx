import { useState } from "react";
import styles from "../../../pages/styles/LoginPage.module.css";
import { validateLogin } from "../lib/validateLogin";
import { AuthHeader } from "./AuthHeader";
import { AuthSubmitButton } from "./AuthSubmitButton";
import { BackToLoginLink } from "./BackToLoginLink";
import { LoginInput } from "./LoginInput";

export function RecoveryForm({ recovery }) {
  const { isLoading, cooldown, errorMessage, submit, clearError } = recovery;
  const [login, setLogin] = useState("");
  const [loginError, setLoginError] = useState("");

  function handleChange(e) {
    setLogin(e.target.value);
    setLoginError("");
    clearError();
  }

  function handleSubmit(e) {
    e.preventDefault();
    const validationError = validateLogin(login);
    if (validationError) {
      setLoginError(validationError);
      return;
    }
    submit(login.trim());
  }

  const message = loginError || errorMessage;

  let buttonLabel = "Recover your Password";
  if (isLoading) buttonLabel = "Sending...";
  else if (cooldown > 0) buttonLabel = `Try again in ${cooldown}s`;

  return (
    <>
      <AuthHeader
        eyebrow="PASSWORD RECOVERY"
        title="Forgot your password?"
        subtitle="Enter your school login. Your request will be sent to an administrator, who will help you restore access."
      />

      <article className={styles.formArticle}>
        <form
          className={styles.form}
          onSubmit={handleSubmit}
          noValidate
          aria-label="Password recovery form"
        >
          <LoginInput
            placeholder="Enter your school login"
            value={login}
            disabled={isLoading}
            hasError={Boolean(loginError)}
            onChange={handleChange}
          />

          {message && (
            <p className={styles.errorText} role="alert">
              {message}
            </p>
          )}

          <AuthSubmitButton
            disabled={isLoading || cooldown > 0}
            showArrow={!isLoading && cooldown === 0}
          >
            {buttonLabel}
          </AuthSubmitButton>

          <BackToLoginLink />
        </form>
      </article>
    </>
  );
}