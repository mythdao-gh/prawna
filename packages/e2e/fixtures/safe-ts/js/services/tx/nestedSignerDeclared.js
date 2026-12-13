import { createNestedChildRegistry } from "./nestedChildRegistry.js";
const declaredRegistry = createNestedChildRegistry();
// Exposes the child flow's attribution to the nested Safe wallet for the duration of `send`
export const withChildDeclared = declaredRegistry.withChild;
export const getChildDeclared = declaredRegistry.get;
