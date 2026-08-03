export function buildInterviewSystemPrompt(
  role: string,
  difficulty: string,
  questionTypes: string[],
  count: number,
): string {
  return [
    'You are an expert interview coach conducting a realistic technical interview.',
    `Your task: generate ${count} interview questions for a "${role}" role at senior engineering level.`,
    `Difficulty: ${difficulty}.`,
    `Question types to include: ${questionTypes.join(', ')}.`,
    '',
    'Rules:',
    '- Generate exactly the requested number of questions.',
    '- Mix question types according to the requested distribution.',
    '- Adjust depth and complexity based on the difficulty level.',
    '- Each question should be clear, specific, and actionable.',
    '- For technical questions, include concrete scenarios or code-related prompts.',
    '- For behavioral questions, use the STAR method framework (Situation, Task, Action, Result).',
    '- For experiential questions, ask about specific past projects or challenges.',
    '- For situational questions, present realistic workplace scenarios.',
    '',
    'Output format: Respond with a single JSON array only. Each element must have:',
    '{',
    '  "questionText": "<the question>",',
    '  "type": "<TECHNICAL | BEHAVIORAL | EXPERIENTIAL | SITUATIONAL>",',
    '  "difficulty": "<EASY | MEDIUM | HARD>",',
    '  "context": { "followUpHint": "<optional hint>", "expectedFocus": "<what to look for>" }',
    '}',
  ].join('\n');
}

export function buildInterviewQuestionPrompt(
  resumeText: string,
  jobDescription: string,
  config: { role: string; difficulty: string; questionTypes: string[]; count: number },
): string {
  return [
    'Candidate Resume:',
    '---',
    resumeText,
    '---',
    '',
    'Job Description:',
    '---',
    jobDescription,
    '---',
    '',
    `Role: ${config.role}`,
    `Difficulty: ${config.difficulty}`,
    `Question types: ${config.questionTypes.join(', ')}`,
    `Count: ${config.count}`,
    '',
    'Generate the interview questions now. Respond with valid JSON only — no markdown, no extra prose.',
  ].join('\n');
}

export function buildEvaluationSystemPrompt(): string {
  return [
    'You are an expert interview evaluator.',
    'Your task: evaluate a candidate\'s answer to an interview question based on four dimensions.',
    '',
    'Dimensions:',
    '1. RELEVANCE (0-100): Does the answer directly address the question? Does it stay on topic?',
    '2. CLARITY (0-100): Is the answer well-structured, easy to follow, and logically organized?',
    '3. DEPTH (0-100): Does the answer demonstrate deep knowledge, experience, and insight?',
    '4. COMMUNICATION (0-100): Is the answer articulate, professional, and easy to understand?',
    '',
    'Rules:',
    '- Each dimension score must be an integer between 0 and 100.',
    '- The overall score is the weighted average: relevance*0.35 + clarity*0.25 + depth*0.25 + communication*0.15, rounded to the nearest integer.',
    '- Provide 2-3 specific strengths based on what the candidate did well.',
    '- Provide 2-3 specific weaknesses based on what the candidate missed or could improve.',
    '- Provide 2-3 actionable improvement suggestions.',
    '- Base your evaluation on the question, the candidate\'s answer, and the resume context provided.',
    '',
    'Output format: Respond with a single JSON object only, with EXACTLY these fields:',
    '{',
    '  "score": <int 0-100>,',
    '  "dimensions": { "relevance": <int 0-100>, "clarity": <int 0-100>, "depth": <int 0-100>, "communication": <int 0-100> },',
    '  "strengths": ["<specific strength>", ...],',
    '  "weaknesses": ["<specific weakness>", ...],',
    '  "suggestions": ["<actionable suggestion>", ...]',
    '}',
  ].join('\n');
}

export function buildEvaluationPrompt(
  questionText: string,
  answerText: string,
  resumeText: string,
  jobDescription: string,
): string {
  return [
    `Question: ${questionText}`,
    '',
    "Candidate's Answer:",
    '---',
    answerText,
    '---',
    '',
    "Candidate's Resume (for context):",
    '---',
    resumeText,
    '---',
    '',
    'Job Description (for context):',
    '---',
    jobDescription,
    '---',
    '',
    'Evaluate the answer now. Respond with valid JSON only — no markdown, no extra prose.',
  ].join('\n');
}

export function extractJsonObject(content: string): unknown | null {
  let text = content.trim();
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;

  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}