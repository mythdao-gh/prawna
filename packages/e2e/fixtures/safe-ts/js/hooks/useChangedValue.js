import { useEffect, useState } from "../stubs/react.js";
// Return the value only if it has been previously set to a non-falsy value
const useChangedValue = (value) => {
	const [_, setPrevValue] = useState(value);
	const [newValue, setNewValue] = useState();
	useEffect(() => {
		setPrevValue((prev) => {
			if (prev) {
				setNewValue(value);
			}
			return value;
		});
	}, [value]);
	return newValue;
};
export default useChangedValue;
