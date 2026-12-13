import { createSlice } from "../stubs/@reduxjs__toolkit.js";
export let PopupType = /* @__PURE__ */ function(PopupType) {
	PopupType["COOKIES"] = "cookies";
	PopupType["OUTREACH"] = "outreach";
	return PopupType;
}({});
const initialState = {
	[PopupType.COOKIES]: { open: false },
	[PopupType.OUTREACH]: { open: false }
};
export const popupSlice = createSlice({
	name: "popups",
	initialState,
	reducers: {
		openCookieBanner: (state, { payload }) => {
			state[PopupType.COOKIES] = {
				...payload,
				open: true
			};
		},
		closeCookieBanner: (state) => {
			state[PopupType.COOKIES] = { open: false };
		},
		openOutreachBanner: (state) => {
			state[PopupType.OUTREACH] = { open: true };
		},
		closeOutreachBanner: (state) => {
			state[PopupType.OUTREACH] = { open: false };
		}
	}
});
export const { openCookieBanner, closeCookieBanner, openOutreachBanner, closeOutreachBanner } = popupSlice.actions;
export const selectCookieBanner = (state) => state[popupSlice.name][PopupType.COOKIES];
export const selectOutreachBanner = (state) => state[popupSlice.name][PopupType.OUTREACH];
