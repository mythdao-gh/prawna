import { useContext } from "../stubs/react.js";
import { useRouter } from "../stubs/next.js";
import { TxModalContext } from "../components/tx-flow.js";
import { AppRoutes } from "../config/routes.js";
import { useSafeAppUrl } from "./safe-apps/useSafeAppUrl.js";
// Returns true when Safe-bar controls (Safe selector, chain selector, nested safes)
// should be disabled. Current reasons: an open tx flow, or being inside a loaded
// Safe App (/apps/open with a resolved appUrl). Extend here when adding a new reason.
export function useIsSafeBarControlDisabled() {
	const { txFlow } = useContext(TxModalContext);
	const router = useRouter();
	const appUrl = useSafeAppUrl();
	const isInsideOpenedSafeApp = router.pathname === AppRoutes.apps.open && Boolean(appUrl);
	return !!txFlow || isInsideOpenedSafeApp;
}
