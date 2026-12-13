import { useAppSelector } from "../../../store/index.js";
import { selectHasOwnTenderly } from "../../../store/settingsSlice.js";
/** The user brought their own Tenderly project (URL and access token in Settings › Environment variables). */
export const useHasOwnTenderly = () => useAppSelector(selectHasOwnTenderly);
