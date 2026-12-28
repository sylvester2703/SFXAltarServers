/**
 * Helpers for generating unique Altar Server IDs (serverCode) and login emails,
 * safely handling deleted records and multiple servers with the same name & surname.
 */

export function getNextServerCode(existingCodes: string[]): string {
  const existingSet = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  let maxNum = 0;

  for (const code of existingSet) {
    const match = /^SFX-AS-(\d+)$/.exec(code);
    if (match) {
      const num = Number.parseInt(match[1]!, 10);
      if (Number.isFinite(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }

  let nextNum = maxNum + 1;
  let candidate = `SFX-AS-${String(nextNum).padStart(3, "0")}`;
  while (existingSet.has(candidate)) {
    nextNum += 1;
    candidate = `SFX-AS-${String(nextNum).padStart(3, "0")}`;
  }

  return candidate;
}

export function formatServerEmailLocalPart(firstName: string, surname: string): string {
  const cleanPart = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 30) || "server";
  return `${cleanPart(firstName)}_${cleanPart(surname)}`;
}

export function nextUniqueServerEmail(baseEmail: string, takenEmails: Set<string>): string {
  const normalized = baseEmail.trim().toLowerCase();
  const [localPart, domain = "sfxaltarservers.com"] = normalized.split("@");
  const cleanLocal = (localPart || "server").replace(/\d+$/, "");
  let candidate = `${cleanLocal}@${domain}`;
  let suffix = 2;

  while (takenEmails.has(candidate)) {
    candidate = `${cleanLocal}${suffix++}@${domain}`;
  }

  return candidate;
}
