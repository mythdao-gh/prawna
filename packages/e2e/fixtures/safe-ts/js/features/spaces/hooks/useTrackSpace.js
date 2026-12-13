import { SPACE_EVENTS } from "../../../services/analytics/events/spaces.js";
import { useTrackOnce } from "../../../services/analytics/useTrackOnce.js";
const useTrackSpace = (safes, activeMembers) => {
	useTrackOnce({
		...SPACE_EVENTS.TOTAL_SAFE_ACCOUNTS,
		label: safes.length
	});
	useTrackOnce({
		...SPACE_EVENTS.TOTAL_ACTIVE_MEMBERS,
		label: activeMembers.length
	});
};
export default useTrackSpace;
