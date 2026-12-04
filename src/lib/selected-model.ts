const STORAGE_KEY = "freeChat.selectedModelId";

export function loadSelectedModelId(): string | null {
  if (!globalThis?.localStorage) {
    return null;
  }
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveSelectedModelId(modelId: string) {
  if (!globalThis?.localStorage) {
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, modelId);
  } catch {
    // Ignore quota / blocked storage errors.
  }
}

export function resolveSelectedModelId(
  models: Array<{ id: string }>,
  preferredId: string | null,
): string {
  if (preferredId && models.some((model) => model.id === preferredId)) {
    return preferredId;
  }
  return models[0]?.id ?? "";
}
