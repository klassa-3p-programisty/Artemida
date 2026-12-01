import { useState } from "react";
import {
  House,
  Bell,
  ClipboardCheck,
  CalendarDays,
  MessageCircle,
  UserRound,
  ChevronRight,
  LogOut,
  Pencil,
} from "lucide-react";

import styles from "./styles/ProfilePage.module.css";

function ProfilePage() {
  const [user, setUser] = useState({
    firstName: "Mykyta",
    lastName: "Rudiak",
    role: "Student",
    className: "3Tpr",
    aboutMe:
      "Third-year student, interested in physics and robotics. I like to plan my week on Sunday evening and keep homework to one clean list.",
  });

  const [isEditing, setIsEditing] = useState(false);
  const [aboutMe, setAboutMe] = useState(user.aboutMe);
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState("");

  const fullName = user.firstName + " " + user.lastName;
  const initials = user.firstName[0] + user.lastName[0];

  const handleEdit = () => {
    setAboutMe(user.aboutMe);
    setIsEditing(true);
  };

  const handleSave = () => {
    setUser({
      ...user,
      aboutMe: aboutMe,
    });

    setIsEditing(false);
  };

  const handleCancel = () => {
    setAboutMe(user.aboutMe);
    setIsEditing(false);
  };

  const handleAvatar = (e) => {
    const file = e.target.files[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPG, PNG and WEBP files are allowed.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Image must be smaller than 2 MB.");
      return;
    }

    setError("");
    setAvatar(URL.createObjectURL(file));
  };

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>▣</div>
          <span>ARTEMIDA</span>
        </div>

        <div className={styles.topAvatar}>MR</div>
      </header>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarTop}>
            <p className={styles.sidebarLabel}>YOUR WORKSPACE</p>

            <nav className={styles.navigation}>
              <a href="#" className={styles.navItem}>
                <House />
                <span>Overview</span>
              </a>

              <a href="#" className={styles.navItem}>
                <Bell />
                <span>Notifications</span>
                <small>4</small>
              </a>

              <a href="#" className={styles.navItem}>
                <ClipboardCheck />
                <span>Tasks</span>
                <small>4</small>
              </a>

              <a href="#" className={styles.navItem}>
                <CalendarDays />
                <span>Calendar</span>
              </a>

              <a href="#" className={styles.navItem}>
                <MessageCircle />
                <span>Chats</span>
                <small>3</small>
              </a>

              <a
                href="/profile"
                className={`${styles.navItem} ${styles.active}`}
              >
                <UserRound />
                <span>My profile</span>
              </a>
            </nav>

            {user.role === "Student" && (
              <div className={styles.classSection}>
                <p className={styles.sidebarLabel}>MY CLASS</p>

                <div className={styles.classBadge}>
                  <span>Class {user.className}</span>
                  <ChevronRight />
                </div>
              </div>
            )}
          </div>

          <div className={styles.sidebarUser}>
            <div className={styles.smallAvatar}>{initials}</div>

            <div className={styles.sidebarUserInfo}>
              <strong>{fullName}</strong>
              <span>
                {user.role} · Class {user.className}
              </span>
            </div>

            <button className={styles.logoutButton} aria-label="Log out">
              <LogOut />
            </button>
          </div>
        </aside>

        <main className={styles.main}>
          <div className={styles.pageHeading}>
            <h1>My profile</h1>
            <p>How you appear to your teachers and class.</p>
          </div>

          <div className={styles.profileGrid}>
            <section className={styles.personalCard}>
              <div className={styles.profileAvatar}>
                {avatar ? <img src={avatar} alt="Profile" /> : initials}
              </div>

              <h2>{fullName}</h2>

              <p className={styles.userRole}>
                {user.role} · Class {user.className}
              </p>

              <label className={styles.photoButton}>
                <Pencil size={14} />
                Edit photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatar}
                  hidden
                />
              </label>

              {error && <p className={styles.errorText}>{error}</p>}

              <div className={styles.profileDetails}>
                <div className={styles.detailRow}>
                  <span>Class</span>
                  <strong>{user.className}</strong>
                </div>

                <div className={styles.detailRow}>
                  <span>Pinned teacher</span>
                  <strong>Anna Kowalska</strong>
                </div>

                <div className={styles.detailRow}>
                  <span>Class teacher</span>
                  <strong>Marian Nowak</strong>
                </div>
              </div>
            </section>

            <div className={styles.rightColumn}>
              <section className={styles.aboutCard}>
                <div className={styles.cardHeading}>
                  <h3>About me</h3>

                  {!isEditing ? (
                    <button className={styles.editButton} onClick={handleEdit}>
                      <Pencil size={14} />
                      Edit
                    </button>
                  ) : (
                    <div className={styles.editActions}>
                      <button
                        className={styles.cancelButton}
                        onClick={handleCancel}
                      >
                        Cancel
                      </button>

                      <button
                        className={styles.saveButton}
                        onClick={handleSave}
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <textarea
                    className={styles.aboutInput}
                    value={aboutMe}
                    onChange={(e) => setAboutMe(e.target.value)}
                    maxLength={500}
                  />
                ) : (
                  <p className={styles.aboutText}>{user.aboutMe}</p>
                )}
              </section>

              {user.role === "Student" && (
                <section className={styles.teacherCard}>
                  <p className={styles.teacherLabel}>PINNED TEACHER</p>

                  <div className={styles.teacherHeader}>
                    <div className={styles.teacherAvatar}>AK</div>

                    <div className={styles.teacherInfo}>
                      <h3>Anna Kowalska</h3>
                      <p>English · Class teacher of 3Tpr</p>
                    </div>

                    <button className={styles.messageButton}>
                      <MessageCircle size={14} />
                      Message
                    </button>
                  </div>

                  <p className={styles.teacherDescription}>
                    Teaches English and creative writing. Office hours are on
                    Wednesday after the last lesson.
                  </p>

                  <div className={styles.subjectList}>
                    <span>English</span>
                    <span>Creative writing</span>
                    <span>Literature</span>
                  </div>
                </section>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default ProfilePage;
