import { createNestedChildRegistry } from "./nestedChildRegistry.js";
const workspaceNoteRegistry = createNestedChildRegistry();
// Exposes the child flow's Workspace note to the nested Safe wallet, which proposes the child as `nestedTransaction`
export const withChildWorkspaceNote = workspaceNoteRegistry.withChild;
export const getChildWorkspaceNote = workspaceNoteRegistry.get;
