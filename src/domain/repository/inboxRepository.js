/** Inbox port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const INBOX_OPERATIONS = Object.freeze([
  "listInbox",
  "getInboxUnreadCount",
  "markInboxRead"
]);
