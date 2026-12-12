// Masks personal identifiers before any text leaves our server.
// Prune's PII shield is a second layer on top of this.

const PATTERNS: Array<{ name: string; re: RegExp; mask: string }> = [
  // Aadhaar: 12 digits, often written 4-4-4
  { name: "aadhaar", re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, mask: "[AADHAAR]" },
  // Indian mobile numbers, with or without +91
  { name: "phone", re: /(?:\+?91[\s-]?)?\b[6-9]\d{9}\b/g, mask: "[PHONE]" },
  { name: "email", re: /\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, mask: "[EMAIL]" },
  // PAN card: 5 letters, 4 digits, 1 letter
  { name: "pan", re: /\b[A-Z]{5}\d{4}[A-Z]\b/g, mask: "[PAN]" },
  // Bank account numbers: 9 to 18 digits
  { name: "bank_account", re: /\b\d{9,18}\b/g, mask: "[ACCOUNT]" },
];

export function maskPII(text: string): { text: string; masked: string[] } {
  const masked: string[] = [];
  let out = text;
  for (const p of PATTERNS) {
    const next = out.replace(p.re, p.mask);
    if (next !== out) masked.push(p.name);
    out = next;
  }
  return { text: out, masked };
}
