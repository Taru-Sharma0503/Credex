// The follow-up rules live in shared code because the server also uses them
// (to decide which email to send), so both sides always agree.
export { CTA_THRESHOLD_MONTHLY, LOW_SAVINGS_THRESHOLD_MONTHLY, conversionBranch, type ConversionBranch } from "@meterline/shared";
