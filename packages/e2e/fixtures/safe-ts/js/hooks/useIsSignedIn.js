import { useAppSelector } from "../store/index.js";
import { isAuthenticated } from "../store/authSlice.js";
export const useIsSignedIn = () => useAppSelector(isAuthenticated);
