/**
 * Re-exported from the component package.
 *
 * The cards and the hero format dates themselves, so the calendar logic has to
 * live where they can reach it — and defining it twice is how the Jalali
 * calendar ends up applied on one page and not the next.
 */
export * from "@fira/ui/dates";
