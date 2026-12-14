import moment from "moment";

export function formatRelativeDate(value: string | Date) {
  const date = moment(value);
  const now = moment();
  const difference = now.diff(date);

  if (difference < 1_000) return "Now";
  if (difference < 60_000) {
    return `${Math.floor(difference / 1_000)}s`;
  }
  if (difference < 3_600_000) {
    return `${Math.floor(difference / 60_000)}m`;
  }
  if (difference < 86_400_000) {
    return `${Math.floor(difference / 3_600_000)}h`;
  }

  return date.format(
    date.year() === now.year()
      ? "MMM D, h:mm A"
      : "MMM D, YYYY, h:mm A",
  );
}
