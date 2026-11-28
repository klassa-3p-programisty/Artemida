export function validateLogin(login) {
  if (login.trim() === "") return "Enter your login";
  return "";
}