import { ATS_RUBRIC } from './ats.rubric';

/**
 * Builds the system prompt for ATS matching.
 *
 * The `"task":"ats_match"` marker lets the MockAdapter (offline fallback)
 * return a task-appropriate response without an API key.
 */
export function buildAtsSystemPrompt(): string {
  const rubric = ATS_RUBRIC.map(
    (d) => `- ${d.id} (weight ${d.weight}): ${d.description}`,
  ).join('\n');

  return [
    'You are an expert ATS (Applicant Tracking System) recruiter for a senior engineering team.',
    'Your job: evaluate how well a resume matches a job description, honestly and without fabrication.',
    'Score evidence in the resume only. If the resume does not mention something, do not assume it.',
    '',
    `"task":"ats_match"`,
    '',
    'SCORING RUBRIC (dimensions, weight = share of the overall score):',
    rubric,
    'The overall score (0-100) must equal the weighted sum of the dimension scores.',
    '',
    'OUTPUT FORMAT: Respond with a single JSON object only, with EXACTLY these fields:',
    '{',
    '  "score": <int 0-100>,',
    '  "summary": "<1-3 sentence summary of the fit>",',
    '  "dimensions": [{"name":"<dimension id>","score":<int 0-100>,"weight":<int>}, ...],',
    '  "matchedKeywords": ["<keyword>", ...],',
    '  "missingKeywords": ["<keyword from the job description missing in the resume>", ...],',
    '  "strengths": ["<concrete strength>", ...],',
    '  "gaps": ["<concrete gap>", ...],',
    '  "suggestions": ["<actionable improvement>", ...]',
    '}',
    '',
    'Rules:',
    '- Use the dimension ids from the rubric for "dimensions".',
    '- "score" must be an integer between 0 and 100.',
    '- Include no markdown code fences, no extra prose — JSON only.',
  ].join('\n');
}

export function buildAtsUserPrompt(input: {
  resumeText: string;
  jobDescription: string;
  jobTitle?: string;
}): string {
  const role = input.jobTitle ? `\nJob title: ${input.jobTitle}\n` : '\nJob title: (not provided)\n';
  return [
    'JOB DESCRIPTION:',
    role,
    input.jobDescription,
    '',
    'RESUME TEXT:',
    '---',
    input.resumeText,
    '---',
  ].join('\n');
}
