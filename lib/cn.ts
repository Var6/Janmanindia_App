/** Join class names, skipping falsy values. Dependency-free. */
export function cn(...xs: Array<string | false | null | undefined>): string {
  return xs.filter(Boolean).join(" ");
}
