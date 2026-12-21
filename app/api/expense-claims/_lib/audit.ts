/** "Claim · Sita Devi · ₹2,300" */
export function claimLabel(c: { applicantName?: string | null; totalAmount?: number | null }): string {
  const amt = typeof c.totalAmount === "number" ? `₹${c.totalAmount.toLocaleString("en-IN")}` : "";
  return ["Claim", c.applicantName, amt].filter(Boolean).join(" · ");
}
