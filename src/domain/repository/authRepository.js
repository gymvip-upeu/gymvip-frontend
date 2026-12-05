/** Auth port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const AUTH_OPERATIONS = Object.freeze([
  "loginApi",
  "verifyMfaLoginApi",
  "logoutApi",
  "getCurrentUserApi",
  "updateCurrentUserApi"
]);
