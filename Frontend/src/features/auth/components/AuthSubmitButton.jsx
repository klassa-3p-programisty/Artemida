import styles from "../../../pages/styles/LoginPage.module.css";

export function AuthSubmitButton({ children, showArrow = false, ...props }) {
  return (
    <button type="submit" className={styles.submitBtn} {...props}>
      <span>{children}</span>
      {showArrow && (
        <span className={styles.arrowSlot} aria-hidden="true">
          <svg width="12" height="11" viewBox="0 0 12 11" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0.675003 5.17505H11.175M6.675 9.67505L11.175 5.17505L6.675 0.675049" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" stroke="white" />
          </svg>
        </span>
      )}
    </button>
  );
}