import styles from "../../../pages/styles/LoginPage.module.css";

export function BackToLoginLink() {
  return (
    <div className={styles.forgotWrapper}>
      <a href="/login" className={styles.forgotLink}>
        Back to Login
      </a>
    </div>
  );
}