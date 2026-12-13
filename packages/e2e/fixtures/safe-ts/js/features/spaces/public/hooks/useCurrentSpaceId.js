import { useUrlSpaceId } from "../../../../hooks/useUrlSpaceId.js";
/** The `spaceId` URL param, or null outside a Workspace (see {@link useUrlSpaceId}). */
export const useCurrentSpaceId = () => useUrlSpaceId();
