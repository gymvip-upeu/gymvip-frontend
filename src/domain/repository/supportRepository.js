/** Support port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const SUPPORT_OPERATIONS = Object.freeze([
  "listSupportTickets",
  "getSupportTicket",
  "createSupportTicket",
  "replySupportTicket",
  "changeSupportTicketStatus",
  "uploadSupportAttachment",
  "downloadSupportAttachment",
  "updateSupportTicket",
  "deleteSupportTicket"
]);
