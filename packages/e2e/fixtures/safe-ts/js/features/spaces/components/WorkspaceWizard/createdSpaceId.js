/** The CGW names the Workspace it created when only the checkout that followed failed. */
export const createdSpaceIdOf = (error) => {
	if (!("data" in error) || typeof error.data !== "object" || error.data === null) return undefined;
	const spaceId = "spaceId" in error.data ? error.data.spaceId : undefined;
	return typeof spaceId === "string" ? spaceId : undefined;
};
