import { useMemo } from "../../../stubs/react.js";
import Fuse from "../../../stubs/fuse.js.js";
const useMembersSearch = (members, query) => {
	const fuse = useMemo(() => new Fuse(members, {
		keys: [
			{ name: "name" },
			{ name: "user.email" },
			{ name: "user.address" }
		],
		threshold: .2,
		findAllMatches: true,
		ignoreLocation: true
	}), [members]);
	return useMemo(() => query ? fuse.search(query).map((result) => result.item) : members, [
		fuse,
		query,
		members
	]);
};
export { useMembersSearch };
