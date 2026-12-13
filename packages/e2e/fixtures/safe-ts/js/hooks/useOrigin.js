import { useEffect, useState } from "../stubs/react.js";
const useOrigin = () => {
	const [origin, setOrigin] = useState("");
	useEffect(() => {
		if (typeof location !== "undefined") {
			setOrigin(location.origin);
		}
	}, []);
	return origin;
};
export default useOrigin;
