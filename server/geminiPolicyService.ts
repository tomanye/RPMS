import { GoogleGenAI } from '@google/genai';
import type {
  PolicyCitation,
  PolicyResultCard,
  PolicySearchCategory,
  PolicySearchResponse,
} from '../src/types/admin.ts';

const CATEGORY_LABELS: Record<PolicySearchCategory, string> = {
  All: 'All Ethiopian Administrative & Legal Frameworks',
  FederalPolicies: 'Ethiopian Federal Government Policies',
  PublicEnterprises: 'Public Enterprise Administration (Proclamation & Directives)',
  CivilServiceHR: 'Civil Service & Human Resource Regulations (Proclamation 1064/2017 & Directives)',
  DelegationAuthority: 'Delegation of Authority & Administrative Accountability',
  OrgGovernance: 'Organizational Structure & Public Governance',
  PerformanceBsc: 'Performance Management & Balanced Scorecard (BSC / EPDMS)',
  ProcurementFinance: 'Public Procurement & Financial Administration',
  DigitalSecurity: 'Digital Government & Information Security (INSA / Electronic Signature)',
  RecordsDataProtection: 'Records Management & Personal Data Protection Proclamation',
  ProclamationsDirectives: 'Federal Negarit Gazeta Proclamations, Regulations & Directives',
};

function isOfficialEthiopianUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes('.gov.et') ||
    lower.includes('negarit') ||
    lower.includes('fsc.gov.et') ||
    lower.includes('csc.gov.et') ||
    lower.includes('mofed.gov.et') ||
    lower.includes('moj.gov.et') ||
    lower.includes('epss.gov.et') ||
    lower.includes('insa.gov.et') ||
    lower.includes('chilot.me') ||
    lower.includes('lawethiopia.com') ||
    lower.includes('ethiopian-law')
  );
}

function extractPublisher(url: string, fallbackTitle: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    return host;
  } catch {
    return fallbackTitle || 'Web Source';
  }
}

function tryParseStructuredJson(rawText: string): {
  overviewAnswer?: string;
  limitationNotice?: string;
  results?: Partial<PolicyResultCard>[];
} | null {
  const cleaned = rawText.trim();
  const fencedMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fencedMatch ? fencedMatch[1] : cleaned;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  } catch {
    return null;
  }
}

export async function searchEthiopianPoliciesWithGrounding(
  query: string,
  category: PolicySearchCategory
): Promise<PolicySearchResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets to run live Google Search Grounding.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const categoryContext = CATEGORY_LABELS[category] || CATEGORY_LABELS.All;
  const todayGc = new Date().toISOString().slice(0, 10);

  const systemInstruction = `You are an Ethiopian Public Administration & Enterprise Legal Research Analyst supporting the Enterprise Balanced Scorecard (BSC) and Employee Performance Management System (EPDMS) for Ethiopian Public Enterprises (e.g., EPSS with 19 branches and 10,000+ staff).

STRICT EVIDENCE & ACCURACY RULES:
1. Use Google Search Grounding to retrieve verifiable, current information prioritizing official Ethiopian government websites (.gov.et), Federal Negarit Gazeta proclamations, Council of Ministers regulations, Civil Service Commission directives, and recognized Ethiopian legal repositories.
2. NEVER fabricate proclamation numbers, article numbers, effective dates, URLs, or legal requirements. If a specific article number or publication date cannot be verified from retrieved sources, explicitly omit it or note that it is unverified.
3. Clearly distinguish verified primary/official Ethiopian legal instruments from secondary commentary. Identify superseded or amended provisions where evidence exists (for instance Federal Civil Servants Proclamation No. 1064/2017 vs. prior Proclamation No. 515/2007, or Public Enterprises Proclamation No. 25/1992).
4. Explain relevance to EPDMS across applicable governance areas: Organizational hierarchy, Delegation of authority, Strategic objective cascading, Employee performance evaluation, KPI accountability, Approval workflows, Management reporting, Organizational governance.
5. Output ONLY a valid JSON object (wrapped in \`\`\`json ... \`\`\` or raw JSON) matching this schema:
{
  "overviewAnswer": "Concise 2-4 sentence executive synthesis grounded strictly in retrieved sources.",
  "limitationNotice": "Optional note if any aspect could not be verified from primary Ethiopian government websites, otherwise empty string.",
  "results": [
    {
      "title": "Exact document or policy title",
      "documentType": "Proclamation | Regulation | Directive | Federal Policy | Legal Analysis",
      "issuingAuthority": "Issuing ministry, commission, or parliament",
      "proclamationNumber": "Verified number if available, else empty string",
      "publicationDate": "Verified date if available, else empty string",
      "effectiveDate": "Verified effective date if available, else empty string",
      "relevantArticles": ["Verified article or section references only"],
      "summary": "2-3 sentence factual summary",
      "verificationStatus": "VerifiedOfficial | VerifiedSecondary | PartialOrUnverified",
      "conflictOrSupersededNote": "Note on amendments or repealed predecessors if verified, else empty string",
      "sourceUrl": "Exact retrieved URL if known",
      "epdmsRelevance": [
        { "area": "Delegation of authority", "explanation": "Concrete impact on EPDMS workflows" }
      ]
    }
  ]
}`;

  const prompt = `Search Category: ${categoryContext}\nUser Query: ${query}\nRetrieval Date: ${todayGc}\n\nSearch authoritative Ethiopian administrative and legal sources and return structured findings grounded in the search results.`;

  let response;
  try {
    response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        tools: [{ googleSearch: {} }],
      },
    });
  } catch (upstreamErr) {
    const rawMsg = (upstreamErr as Error)?.message || 'Gemini API request failed.';
    let cleanMsg = rawMsg;
    let statusCode = 502;
    try {
      const parsedErr = JSON.parse(rawMsg);
      if (parsedErr?.error?.message) cleanMsg = parsedErr.error.message;
      if (typeof parsedErr?.error?.code === 'number') statusCode = parsedErr.error.code;
    } catch {
      if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) statusCode = 429;
    }
    const err = new Error(cleanMsg) as Error & { statusCode?: number };
    err.statusCode = statusCode;
    throw err;
  }

  const rawText = (response.text || '').trim();
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

  const citationsMap = new Map<string, PolicyCitation>();
  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    if (!uri) continue;
    if (!citationsMap.has(uri)) {
      const title = chunk.web?.title || uri;
      citationsMap.set(uri, {
        title,
        url: uri,
        publisher: extractPublisher(uri, title),
        isOfficialEthiopianSource: isOfficialEthiopianUrl(uri),
      });
    }
  }

  const groundingCitations = Array.from(citationsMap.values()).sort((a, b) =>
    a.isOfficialEthiopianSource === b.isOfficialEthiopianSource
      ? 0
      : a.isOfficialEthiopianSource
      ? -1
      : 1
  );

  const parsed = tryParseStructuredJson(rawText);
  const results: PolicyResultCard[] = (parsed?.results || []).map((item, idx) => {
    const matchedCitation =
      groundingCitations.find(
        (c) =>
          (item.sourceUrl && c.url === item.sourceUrl) ||
          (item.title && c.title.toLowerCase().includes(item.title.toLowerCase().slice(0, 18)))
      ) || groundingCitations[idx];

    const resolvedUrl =
      item.sourceUrl && /^https?:\/\//i.test(item.sourceUrl)
        ? item.sourceUrl
        : matchedCitation?.url;

    const isOfficial = resolvedUrl ? isOfficialEthiopianUrl(resolvedUrl) : false;

    return {
      id: `POL-${Date.now()}-${idx + 1}`,
      title: item.title?.trim() || matchedCitation?.title || `Ethiopian Legal Finding ${idx + 1}`,
      documentType: item.documentType?.trim() || 'Legal Framework',
      issuingAuthority: item.issuingAuthority?.trim() || 'Federal Democratic Republic of Ethiopia',
      proclamationNumber: item.proclamationNumber?.trim() || undefined,
      publicationDate: item.publicationDate?.trim() || undefined,
      effectiveDate: item.effectiveDate?.trim() || undefined,
      retrievalDate: todayGc,
      relevantArticles: Array.isArray(item.relevantArticles)
        ? item.relevantArticles.filter((a) => typeof a === 'string' && a.trim().length > 0)
        : [],
      summary: item.summary?.trim() || 'Grounded summary unavailable.',
      epdmsRelevance: Array.isArray(item.epdmsRelevance)
        ? item.epdmsRelevance.filter((r) => r && r.area && r.explanation)
        : [],
      sourceUrl: resolvedUrl,
      verificationStatus:
        item.verificationStatus === 'VerifiedOfficial' || isOfficial
          ? 'VerifiedOfficial'
          : resolvedUrl
          ? 'VerifiedSecondary'
          : 'PartialOrUnverified',
      conflictOrSupersededNote: item.conflictOrSupersededNote?.trim() || undefined,
    };
  });

  if (results.length === 0 && rawText) {
    results.push({
      id: `POL-${Date.now()}-1`,
      title: query,
      documentType: categoryContext,
      issuingAuthority: groundingCitations[0]?.publisher || 'Google Search Grounding',
      retrievalDate: todayGc,
      relevantArticles: [],
      summary: rawText.replace(/```json|```/g, '').slice(0, 900),
      epdmsRelevance: [
        {
          area: 'Organizational governance',
          explanation: 'Review retrieved policy text with HR Governance and Legal Counsel before applying workflow changes.',
        },
      ],
      sourceUrl: groundingCitations[0]?.url,
      verificationStatus: groundingCitations[0]?.isOfficialEthiopianSource
        ? 'VerifiedOfficial'
        : groundingCitations.length > 0
        ? 'VerifiedSecondary'
        : 'PartialOrUnverified',
    });
  }

  return {
    query,
    category,
    overviewAnswer:
      parsed?.overviewAnswer?.trim() ||
      (results[0]?.summary ?? 'Retrieved grounded policy overview from Google Search.'),
    results,
    groundingCitations,
    limitationNotice:
      parsed?.limitationNotice?.trim() ||
      (groundingCitations.length === 0
        ? 'No external grounding citations were returned for this query; treat summary as advisory and verify against official Federal Negarit Gazeta publications.'
        : undefined),
    retrievedAtGc: new Date().toISOString(),
  };
}
