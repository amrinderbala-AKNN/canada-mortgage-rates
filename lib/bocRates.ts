// Single source of truth for Bank of Canada figures used across the site.
// AFTER EACH BoC ANNOUNCEMENT: update overnight/prime/bankRate/lastDecision/nextDecision here, then push.
// prime = overnight + 2.20 (big-bank convention); bankRate = overnight + 0.25.
export const BOC = {
  overnight: "2.75",
  prime: "4.95",
  bankRate: "3.00",
  lastDecision: "Dec 9, 2026",
  nextDecision: "Jan 27, 2027",
};
// Announcement dates (2026 from the BoC schedule; 2027 published July 27, 2026)
export const BOC_DATES = [
  "2026-01-28","2026-03-18","2026-04-29","2026-06-10","2026-07-15","2026-09-02","2026-10-28","2026-12-09",
  "2027-01-27","2027-03-03","2027-04-28","2027-06-02","2027-07-21","2027-09-08","2027-10-27","2027-12-08",
];
