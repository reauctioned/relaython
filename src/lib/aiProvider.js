export const TEXT_MODEL_STORAGE_KEY = 'technergy-text-model';
export const DEFAULT_TEXT_MODEL = 'gemini-3.5-flash-lite';
export const TEXT_MODELS = [
  { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash Lite', description: 'Fast default for text and analysis.' },
  { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', description: 'Higher capability; Google returned a temporary high-demand error during the last test.' },
];

export function getSelectedTextModel() {
  if (typeof window === 'undefined') return DEFAULT_TEXT_MODEL;
  const selected = window.localStorage.getItem(TEXT_MODEL_STORAGE_KEY);
  return TEXT_MODELS.some((model) => model.id === selected) ? selected : DEFAULT_TEXT_MODEL;
}
