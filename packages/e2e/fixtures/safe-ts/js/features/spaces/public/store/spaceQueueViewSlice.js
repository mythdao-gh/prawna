import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
export const spaceQueueViewInitialState = {
	groupBy: "status",
	collapseAll: false
};
// A Record, so adding a grouping to QueueGroupBy fails to compile until it is listed here
const QUEUE_GROUP_BYS = {
	status: true,
	next: true,
	safe: true,
	network: true
};
const isQueueGroupBy = (value) => typeof value === "string" && Object.hasOwn(QUEUE_GROUP_BYS, value);
/** Checks each saved field on its own, so a bad one falls back to its default without resetting the others */
export const migrateSpaceQueueView = (state) => {
	const saved = typeof state === "object" && state !== null ? state : {};
	return {
		groupBy: isQueueGroupBy(saved.groupBy) ? saved.groupBy : spaceQueueViewInitialState.groupBy,
		collapseAll: typeof saved.collapseAll === "boolean" ? saved.collapseAll : spaceQueueViewInitialState.collapseAll
	};
};
export const spaceQueueViewSlice = createSlice({
	name: "spaceQueueView",
	initialState: spaceQueueViewInitialState,
	reducers: {
		setQueueGroupBy: (state, { payload }) => {
			state.groupBy = payload;
		},
		setQueueCollapseAll: (state, { payload }) => {
			state.collapseAll = payload;
		}
	}
});
export const { setQueueGroupBy, setQueueCollapseAll } = spaceQueueViewSlice.actions;
export const selectQueueGroupBy = (state) => state[spaceQueueViewSlice.name].groupBy;
export const selectQueueCollapseAll = (state) => state[spaceQueueViewSlice.name].collapseAll;
