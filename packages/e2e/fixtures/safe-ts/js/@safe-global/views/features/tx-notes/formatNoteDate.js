import { format } from "../../../../stubs/date-fns.js";
/** "11 Nov, 09:40", as in the Workspace queue */
export const formatNoteDate = (timestamp) => format(timestamp, "d MMM, HH:mm");
