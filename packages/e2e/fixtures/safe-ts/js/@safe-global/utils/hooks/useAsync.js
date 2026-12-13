import { useCallback, useEffect, useState } from "../../../stubs/react.js";
import { asError } from "../services/exceptions/utils.js";
const useAsync = (asyncCall, dependencies, clearData = true) => {
	const [data, setData] = useState();
	const [error, setError] = useState();
	const [loading, setLoading] = useState(false);
	// eslint-disable-next-line react-hooks/exhaustive-deps
	const callback = useCallback(asyncCall, dependencies);
	useEffect(() => {
		setError(undefined);
		const promise = callback();
		// Not a promise, exit early
		if (!promise) {
			setData(undefined);
			setLoading(false);
			return;
		}
		let isCurrent = true;
		clearData && setData(undefined);
		setLoading(true);
		promise.then((val) => {
			isCurrent && setData(val);
		}).catch((err) => {
			isCurrent && setError(asError(err));
		}).finally(() => {
			isCurrent && setLoading(false);
		});
		return () => {
			isCurrent = false;
		};
	}, [callback, clearData]);
	return [
		data,
		error,
		loading
	];
};
export default useAsync;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const useAsyncCallback = (callback) => {
	const [error, setError] = useState();
	const [isLoading, setLoading] = useState(false);
	const asyncCallback = useCallback(async (...args) => {
		setError(undefined);
		const result = callback(...args);
		// Not a promise, exit early
		if (!result) {
			setLoading(false);
			return result;
		}
		setLoading(true);
		result.catch((err) => {
			setError(asError(err));
		}).finally(() => {
			setLoading(false);
		});
		return result;
	}, [callback]);
	return {
		asyncCallback,
		error,
		isLoading
	};
};
