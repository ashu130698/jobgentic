/**
 * ATS scoring rubric.
 *
 * The rubric is the "brainstorming" artifact: five weighted dimensions that
 * decompose a match into measurable parts. Weights total 100. The LLM scores
 * each dimension 0–100 and the overall score should reflect the weighted sum
 * (the model is asked to keep this internally consistent).
 */
export interface RubricDimension {
  id: string;
  label: string;
  weight: number;
  description: string;
}

export const ATS_RUBRIC: readonly RubricDimension[] = [
  {
    id: 'skills_match',
    label: 'Skills & Technical Match',
    weight: 40,
    description:
      'Presence of the concrete skills, tools, and technologies named in the job description, plus any proficiency hints (e.g. "expert in X", "3+ years of Y").',
  },
  {
    id: 'experience',
    label: 'Experience & Seniority',
    weight: 25,
    description:
      'Relevance and level of the candidate’s experience: years, progression, scope of responsibility, and alignment with the role’s seniority.',
  },
  {
    id: 'education',
    label: 'Education & Certifications',
    weight: 15,
    description:
      'Relevance of degrees and any certifications the job description requires or prefers.',
  },
  {
    id: 'soft_skills',
    label: 'Soft Skills & Culture Fit',
    weight: 10,
    description:
      'Evidence of collaboration, communication, leadership, initiative, and alignment with the job description’s stated values.',
  },
  {
    id: 'resume_quality',
    label: 'Resume Quality',
    weight: 10,
    description:
      'Action verbs, quantified achievements, keyword density, clarity, and professional formatting.',
  },
];

export const ATS_DIMENSION_IDS = ATS_RUBRIC.map((d) => d.id) as readonly string[];

export function atsRubricTotalWeight(): number {
  return ATS_RUBRIC.reduce((sum, d) => sum + d.weight, 0);
}
