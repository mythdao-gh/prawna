export const describeSuggestion = (reason) => reason.safes.length === 1 ? `Signer of ${reason.safes[0]}` : `Signer of ${reason.safes.length} Safes`;
