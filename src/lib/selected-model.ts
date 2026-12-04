const STORAGE_KEY = "freeChat.selectedModelId";

export function loadSelectedModelId(): string | null {
  if (!globalThis?.localStorage) {
    return null;
  }
  return localStorage.getItem(STORAGE_KEY);
}

export function saveSelectedModelId(modelId: string) {
  if (!globalThis?.localStorage) {
    return;
  }
  localStorage.setItem(STORAGE_KEY, modelId);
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
