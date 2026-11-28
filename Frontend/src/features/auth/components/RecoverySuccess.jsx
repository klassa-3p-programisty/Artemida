import { AuthHeader } from "./AuthHeader";
import { BackToLoginLink } from "./BackToLoginLink";

export function RecoverySuccess() {
  return (
    <>
      <AuthHeader
        role="status"
        eyebrow="REQUEST SENT"
        title="Request received."
        subtitle="If an account with this login exists, an administrator will review your request."
      />

      <BackToLoginLink />
    </>
  );
}