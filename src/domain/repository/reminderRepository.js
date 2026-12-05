/** Reminder port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const REMINDER_OPERATIONS = Object.freeze([
  "getReminderConfigApi",
  "updateReminderConfigApi",
  "evaluateRemindersNowApi",
  "getReminderCutsApi",
  "getReminderScheduleApi"
]);
