import styles from "../../../pages/styles/LoginPage.module.css";

export function LoginInput({
  id = "login",
  label = "Login",
  name = "login",
  autoComplete = "username",
  hasError = false,
  className = "",
  ...props
}) {
  return (
    <div className={styles.inputGroup}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>

      <div className={styles.inputWrapper}>
        <span className={styles.iconSlot} aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M16.5 9H12L10.5 11.25H7.5L6 9H1.5" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" stroke="#8C9278" />
            <path d="M4.125 3.75H13.875L16.5 9V13.5C16.5 13.8978 16.342 14.2794 16.0607 14.5607C15.7794 14.842 15.3978 15 15 15H3C2.60218 15 2.22064 14.842 1.93934 14.5607C1.65804 14.2794 1.5 13.8978 1.5 13.5V9L4.125 3.75Z" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" stroke="#8C9278" />
          </svg>
        </span>

        <input
          id={id}
          name={name}
          type="text"
          autoComplete={autoComplete}
          aria-invalid={hasError ? "true" : "false"}
          className={`${styles.input} ${hasError ? styles.inputError : ""} ${className}`}
          {...props}
        />
      </div>
    </div>
  );
}