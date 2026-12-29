import { Aisle } from 'interfaces/Aisle';

/** The message that refuses saving the market form, or undefined when it can be saved. */
export function marketFormError(formData: { name: string; aisles: Aisle[] }): string | undefined {
  if (!formData.name) return 'Market name is required.';

  // An imported backup may hold the number as a number, or not at all.
  const unnamedAisle = formData.aisles.find((a) => !a.name.trim() && String(a.number ?? '').trim());
  if (unnamedAisle) return `Name aisle ${String(unnamedAisle.number).trim()}, or remove it.`;

  return undefined;
}
