/** Member port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const MEMBER_OPERATIONS = Object.freeze([
  "memberOverview",
  "memberWorkspace",
  "registerMember",
  "provisionMember",
  "setMemberStatus",
  "getMemberAttendance",
  "checkInMember",
  "cancelMemberPeriod",
  "appSession",
  "appProfile",
  "changeMemberPassword"
]);
