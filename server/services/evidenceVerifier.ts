export interface EvidenceAuditSummary {
  totalChecked: number;
  verifiedCount: number;
  flaggedCount: number;
  unverifiedItems: string[];
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function quoteExistsInSource(originalRequest: string, quote: string): boolean {
  const cleanQuote = normalizeForMatch(quote.replace(/^["']+|["']+$/g, ''));
  if (!cleanQuote || cleanQuote.length < 2) return false;
  const normalizedSource = normalizeForMatch(originalRequest);
  return normalizedSource.includes(cleanQuote);
}

export function verifyEvidencePayload<
  C extends { id: string; sourceQuote: string; reviewStatus: string; explanation: string },
  U extends { id: string; sourceQuote: string; reviewStatus: string; explanation: string },
  M extends { id: string; sourceQuote: string; reviewStatus: string }
>(
  originalRequest: string,
  confirmed: C[],
  unclear: U[],
  missing: M[]
): {
  confirmed: C[];
  unclear: U[];
  missing: M[];
  audit: EvidenceAuditSummary;
} {
  let verifiedCount = 0;
  let flaggedCount = 0;
  const unverifiedItems: string[] = [];

  const verifiedConfirmed = confirmed.map((item) => {
    const cleanedQuote = item.sourceQuote.replace(/^["']+|["']+$/g, '').trim();
    const matched = quoteExistsInSource(originalRequest, cleanedQuote);
    if (matched) {
      verifiedCount++;
      return {
        ...item,
        sourceQuote: cleanedQuote,
        reviewStatus: 'verified' as const,
      };
    }
    flaggedCount++;
    unverifiedItems.push(item.id);
    return {
      ...item,
      sourceQuote: cleanedQuote,
      reviewStatus: 'flagged_unverified' as const,
      explanation: `${item.explanation} [Evidence check: exact quote not matched verbatim in original text — review before confirming.]`,
    };
  });

  const verifiedUnclear = unclear.map((item) => {
    const cleanedQuote = item.sourceQuote.replace(/^["']+|["']+$/g, '').trim();
    const matched = quoteExistsInSource(originalRequest, cleanedQuote);
    if (matched) {
      verifiedCount++;
      return {
        ...item,
        sourceQuote: cleanedQuote,
        reviewStatus: 'needs_review' as const,
      };
    }
    flaggedCount++;
    unverifiedItems.push(item.id);
    return {
      ...item,
      sourceQuote: cleanedQuote,
      reviewStatus: 'flagged_unverified' as const,
      explanation: `${item.explanation} [Evidence check: phrase could not be matched verbatim — verify against original text.]`,
    };
  });

  const cleanMissing = missing.map((item) => ({
    ...item,
    sourceQuote: '' as const,
    reviewStatus: 'needs_review' as const,
  }));

  return {
    confirmed: verifiedConfirmed,
    unclear: verifiedUnclear,
    missing: cleanMissing,
    audit: {
      totalChecked: confirmed.length + unclear.length,
      verifiedCount,
      flaggedCount,
      unverifiedItems,
    },
  };
}
