import type {
  MatchingCriteria,
  MatchingFactorBreakdown,
  Profile,
  RecommendedResource,
  Resource,
} from '../types';

export const MATCHING_WEIGHTS = {
  titleSimilarity: 30,
  subjectMatch: 25,
  categoryMatch: 15,
  semesterMatch: 15,
  branchMatch: 10,
  availability: 5,
} as const;

const RELATED_BRANCH_GROUPS: string[][] = [
  ['computer science', 'information technology', 'artificial intelligence & data science'],
  ['electronics & communication', 'electrical engineering'],
  ['mechanical engineering', 'civil engineering'],
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1);
}

function computeTextSimilarity(input: string, target: string): number {
  const cleanInput = input.trim().toLowerCase();
  const cleanTarget = target.trim().toLowerCase();
  if (!cleanInput || !cleanTarget) return 0;
  if (cleanTarget.includes(cleanInput)) return 1;

  const inputTokens = tokenize(cleanInput);
  const targetTokens = new Set(tokenize(cleanTarget));
  if (inputTokens.length === 0 || targetTokens.size === 0) return 0;

  let matched = 0;
  for (const token of inputTokens) {
    if (targetTokens.has(token)) {
      matched += 1;
    } else {
      for (const t of targetTokens) {
        if (t.startsWith(token) || token.startsWith(t)) {
          matched += 0.6;
          break;
        }
      }
    }
  }

  return Math.min(1, matched / inputTokens.length);
}

function areRelatedBranches(a: string, b: string): boolean {
  const la = a.trim().toLowerCase();
  const lb = b.trim().toLowerCase();
  if (!la || !lb) return false;
  return RELATED_BRANCH_GROUPS.some((group) => group.includes(la) && group.includes(lb));
}

export function scoreResourceMatch(
  resource: Resource,
  criteria: MatchingCriteria,
  profile?: Profile | null,
): RecommendedResource {
  const effectiveQuery = criteria.query?.trim() || '';
  const effectiveSubject = criteria.subject?.trim() || '';
  const effectiveCategory = criteria.category || '';
  const effectiveSemester = criteria.semester ?? profile?.semester ?? null;
  const effectiveBranch = (criteria.branch?.trim() || profile?.branch?.trim() || '');

  let earnedWeight = 0;
  let activeMaxWeight = 0;
  const matchedFactors: string[] = [];

  // 1. Title similarity (30%)
  let titleScore = 0;
  if (effectiveQuery) {
    activeMaxWeight += MATCHING_WEIGHTS.titleSimilarity;
    const sim = computeTextSimilarity(effectiveQuery, `${resource.title} ${resource.subject}`);
    titleScore = Math.round(sim * MATCHING_WEIGHTS.titleSimilarity * 10) / 10;
    earnedWeight += titleScore;
    if (sim >= 0.4) matchedFactors.push('title');
  }

  // 2. Subject match (25%)
  let subjectScore = 0;
  if (effectiveSubject) {
    activeMaxWeight += MATCHING_WEIGHTS.subjectMatch;
    const sim = computeTextSimilarity(effectiveSubject, `${resource.subject} ${resource.title}`);
    subjectScore = Math.round(sim * MATCHING_WEIGHTS.subjectMatch * 10) / 10;
    earnedWeight += subjectScore;
    if (sim >= 0.5) matchedFactors.push('subject');
  }

  // 3. Category match (15%)
  let categoryScore = 0;
  if (effectiveCategory) {
    activeMaxWeight += MATCHING_WEIGHTS.categoryMatch;
    if (resource.category === effectiveCategory) {
      categoryScore = MATCHING_WEIGHTS.categoryMatch;
      earnedWeight += categoryScore;
      matchedFactors.push('selected category');
    }
  }

  // 4. Semester match (15%)
  let semesterScore = 0;
  if (effectiveSemester && effectiveSemester >= 1 && effectiveSemester <= 8) {
    activeMaxWeight += MATCHING_WEIGHTS.semesterMatch;
    const diff = Math.abs(resource.semester - effectiveSemester);
    if (diff === 0) {
      semesterScore = MATCHING_WEIGHTS.semesterMatch;
      matchedFactors.push('semester');
    } else if (diff === 1) {
      semesterScore = 9;
      matchedFactors.push('adjacent semester');
    } else if (diff === 2) {
      semesterScore = 4;
    }
    earnedWeight += semesterScore;
  }

  // 5. Branch match (10%)
  let branchScore = 0;
  if (effectiveBranch) {
    activeMaxWeight += MATCHING_WEIGHTS.branchMatch;
    if (resource.branch.toLowerCase() === effectiveBranch.toLowerCase()) {
      branchScore = MATCHING_WEIGHTS.branchMatch;
      matchedFactors.push('branch');
    } else if (areRelatedBranches(resource.branch, effectiveBranch)) {
      branchScore = 5;
      matchedFactors.push('related branch');
    }
    earnedWeight += branchScore;
  }

  // 6. Availability (5%)
  activeMaxWeight += MATCHING_WEIGHTS.availability;
  const availabilityScore =
    resource.availability === 'Available'
      ? MATCHING_WEIGHTS.availability
      : resource.availability === 'Reserved'
        ? 2
        : 0;
  earnedWeight += availabilityScore;
  if (resource.availability === 'Available') {
    matchedFactors.push('availability');
  }

  const normalizedScore =
    activeMaxWeight > 0 ? Math.round((earnedWeight / activeMaxWeight) * 100) : 0;

  const breakdown: MatchingFactorBreakdown = {
    titleSimilarity: titleScore,
    subjectMatch: subjectScore,
    categoryMatch: categoryScore,
    semesterMatch: semesterScore,
    branchMatch: branchScore,
    availabilityScore,
  };

  const explanation = buildExplanation(matchedFactors, resource);

  return {
    resource,
    score: Math.min(100, Math.max(0, normalizedScore)),
    breakdown,
    explanation,
    matchedFactors,
  };
}

function buildExplanation(matchedFactors: string[], resource: Resource): string {
  const meaningful = matchedFactors.filter((f) => f !== 'availability');

  if (meaningful.length === 0) {
    if (resource.availability === 'Available') {
      return 'Recommended because this resource is currently available for immediate campus sharing.';
    }
    return 'Shown for reference; currently unavailable for immediate borrowing.';
  }

  const formatted =
    meaningful.length === 1
      ? meaningful[0]
      : `${meaningful.slice(0, -1).join(', ')}, and ${meaningful[meaningful.length - 1]}`;

  const availabilitySuffix =
    resource.availability === 'Available' ? ' and is currently available' : '';

  return `Recommended because this resource matches your ${formatted}${availabilitySuffix}.`;
}

export function getRecommendedResources(
  resources: Resource[],
  criteria: MatchingCriteria,
  profile?: Profile | null,
  excludeUserId?: string,
  limit = 6,
): RecommendedResource[] {
  return resources
    .filter((r) => !excludeUserId || r.owner_id !== excludeUserId)
    .map((r) => scoreResourceMatch(r, criteria, profile))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.resource.availability === 'Available' && b.resource.availability !== 'Available') {
        return -1;
      }
      if (b.resource.availability === 'Available' && a.resource.availability !== 'Available') {
        return 1;
      }
      return (b.resource.owner_trust_score ?? 50) - (a.resource.owner_trust_score ?? 50);
    })
    .slice(0, limit);
}
