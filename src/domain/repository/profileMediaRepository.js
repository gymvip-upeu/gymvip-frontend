/** ProfileMedia port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const PROFILE_MEDIA_OPERATIONS = Object.freeze([
  "validateImage",
  "uploadAvatar",
  "uploadCommercialImage",
  "loadProfileImage",
  "isProtectedProfileImage",
  "requestEmailChange",
  "confirmEmailChange"
]);
