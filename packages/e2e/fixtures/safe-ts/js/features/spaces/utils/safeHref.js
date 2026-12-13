import { withSpaceId } from "../../../hooks/useUrlSpaceId.js";
/** A link to `pathname` for the Safe, in the given Workspace; undefined when the chain has no short name. */
export const buildSafeHref = (pathname, shortName, address, spaceId) => shortName ? {
	pathname,
	query: withSpaceId({ safe: `${shortName}:${address}` }, spaceId)
} : undefined;
