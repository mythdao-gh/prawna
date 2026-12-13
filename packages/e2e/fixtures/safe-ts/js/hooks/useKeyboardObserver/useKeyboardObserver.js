import { useEffect } from "../../stubs/react.js";
import { useAppDispatch } from "../../store/index.js";
import { listeners } from "./keyboardListeners.js";
import { actionHandlers } from "./keyboardActionHandlers.js";
const useKeyboardObserver = () => {
	const dispatch = useAppDispatch();
	useEffect(() => {
		const handleKeyDown = (event) => {
			for (const listener of listeners) {
				const action = listener(event);
				if (action !== undefined) {
					event.preventDefault();
					actionHandlers[action](dispatch);
					return;
				}
			}
		};
		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [dispatch]);
};
export default useKeyboardObserver;
