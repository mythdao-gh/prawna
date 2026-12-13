import { useMemo } from "../../stubs/react.js";
import Fuse from "../../stubs/fuse.js.js";
const useAppsSearch = (apps, query) => {
	const fuse = useMemo(() => new Fuse(apps, {
		keys: [
			{
				name: "name",
				weight: .99
			},
			{
				name: "description",
				weight: .5
			},
			{
				name: "tags",
				weight: .99
			}
		],
		// https://fusejs.io/api/options.html#threshold
		// Very naive explanation: threshold represents how accurate the search results should be. The default is 0.6
		// I tested it and found it to make the search results more accurate when the threshold is 0.3
		// 0 - 1, where 0 is the exact match and 1 matches anything
		threshold: .3,
		findAllMatches: true
	}), [apps]);
	const results = useMemo(() => query ? fuse.search(query).map((result) => result.item) : apps, [
		fuse,
		apps,
		query
	]);
	return results;
};
export { useAppsSearch };
