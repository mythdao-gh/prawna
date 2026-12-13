import { toggleGlobalSearch } from "../../features/global-search/public/store/globalSearchSlice.js";
import { KeyboardAction } from "./keyboardListeners.js";
export const actionHandlers = { [KeyboardAction.GLOBAL_SEARCH]: (dispatch) => dispatch(toggleGlobalSearch()) };
