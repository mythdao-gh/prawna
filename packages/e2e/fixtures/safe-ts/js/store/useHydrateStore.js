import { useEffect } from "../stubs/react.js";
import { getPersistedState } from "./index.js";
import { HYDRATE_ACTION } from "./hydrateAction.js";
export const useHydrateStore = (store) => {
	useEffect(() => {
		store.dispatch({
			type: HYDRATE_ACTION,
			payload: getPersistedState()
		});
	}, [store]);
};
