import styles from "../../../pages/styles/LoginPage.module.css";

export function AuthBrandPanel() {
  return (
    <div className={styles.left}>
      <article className={styles.artLogo}>
        <div className={styles.logoBox} aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M1.66669 3.33331H7.50002C8.16306 3.33331 8.79895 3.59671 9.26779 4.06555C9.73663 4.53439 10 5.17027 10 5.83331V16.6666C10 16.2246 9.82443 15.8007 9.51186 15.4881C9.1993 15.1756 8.77538 15 8.33335 15H1.66669V3.33331Z" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" stroke="#3F5121" />
            <path d="M18.3333 3.33331H12.5C11.837 3.33331 11.2011 3.59671 10.7322 4.06555C10.2634 4.53439 10 5.17027 10 5.83331V16.6666C10 16.2246 10.1756 15.8007 10.4882 15.4881C10.8007 15.1756 11.2246 15 11.6667 15H18.3333V3.33331Z" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" stroke="#3F5121" />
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
          Less time keeping track. More time moving forward. Your
          assignments, conversations and next big ideas start <br />
          here.
        </p>
      </article>
    </div>
  );
}