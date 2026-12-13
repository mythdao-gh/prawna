import { formatTimeUntil, formatUtcDayTime } from "../../../../../../utils/utils/date.js";
/** `Applies in 9 minutes · Oct 13, 13:02 UTC`. */
export const formatAppliesAt = (appliesAt, nowMs) => `Applies in ${formatTimeUntil(appliesAt, nowMs)} · ${formatUtcDayTime(appliesAt)}`;
