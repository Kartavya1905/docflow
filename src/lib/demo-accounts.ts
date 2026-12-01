// Seeded demo accounts for reviewers. Public by design: they only unlock demo data.
export const DEMO_PASSWORD = "DocFlow-demo-2026";

export const DEMO_ACCOUNTS = [
  { email: "alice@example.com", name: "Alice Owner", role: "Owns the sample document" },
  { email: "bob@example.com", name: "Bob Collaborator", role: "Sample document is shared with Bob" },
  { email: "carol@example.com", name: "Carol Outsider", role: "No access to the sample document" },
] as const;
