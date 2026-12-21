/** "Laptop · MacBook Air M2 · SN123" */
export function assetLabel(a: { type?: string | null; name?: string | null; identifier?: string | null }): string {
  const type = a.type ? a.type.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "";
  return [type, a.name, a.identifier].filter(Boolean).join(" · ") || "Asset";
}
