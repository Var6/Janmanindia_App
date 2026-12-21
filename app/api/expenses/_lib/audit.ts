/** "Travel · Auto to court · ₹450" */
export function expenseLabel(e: { category?: string | null; title?: string | null; amount?: number | null }): string {
  const cat = e.category ? e.category.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "";
  const amt = typeof e.amount === "number" ? `₹${e.amount.toLocaleString("en-IN")}` : "";
  return [cat, e.title, amt].filter(Boolean).join(" · ") || "Expense";
}
