import styles from "../../../pages/styles/LoginPage.module.css";

export function AuthHeader({ eyebrow, title, subtitle, ...props }) {
  return (
    <article className={styles.headerArticle} {...props}>
      <p className={styles.eyebrow}>{eyebrow}</p>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.subtitle}>{subtitle}</p>
    </article>
  );
}