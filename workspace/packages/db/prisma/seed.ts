/**
 * Database seed.
 *
 * Idempotent: safe to run repeatedly. Seeds the billing catalog (plans),
 * question categories, and a few curated questions so the app is usable
 * immediately after `pnpm db:migrate && pnpm db:seed`.
 */

import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function upsertPlans(): Promise<void> {
  const plans: Prisma.PlanCreateInput[] = [
    {
      stripePriceId: 'price_free_v1',
      name: 'Free',
      interval: 'MONTHLY',
      priceCents: 0,
      currency: 'usd',
      featuresJson: { monthlySessions: 2, aiMinutes: 0, transcriptAccess: false },
    },
    {
      stripePriceId: 'price_pro_monthly_v1',
      name: 'Pro',
      interval: 'MONTHLY',
      priceCents: 1999,
      currency: 'usd',
      featuresJson: { monthlySessions: 30, aiMinutes: 120, transcriptAccess: true },
    },
    {
      stripePriceId: 'price_pro_yearly_v1',
      name: 'Pro Yearly',
      interval: 'YEARLY',
      priceCents: 19190,
      currency: 'usd',
      featuresJson: { monthlySessions: 30, aiMinutes: 120, transcriptAccess: true },
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { stripePriceId: plan.stripePriceId },
      create: plan,
      update: plan,
    });
  }

  console.log(`[seed] upserted ${plans.length} plans`);
}

async function upsertCategories(): Promise<void> {
  const categories: Prisma.QuestionCategoryCreateInput[] = [
    { slug: 'behavioral', name: 'Behavioral', description: 'STAR-method questions about past experience.' },
    { slug: 'technical', name: 'Technical', description: 'Coding, algorithms, and domain fundamentals.' },
    { slug: 'system-design', name: 'System Design', description: 'Architecture and scalability questions.' },
    { slug: 'general', name: 'General', description: 'Career goals, salary, and company fit.' },
  ];

  for (const category of categories) {
    await prisma.questionCategory.upsert({
      where: { slug: category.slug },
      create: category,
      update: category,
    });
  }

  console.log(`[seed] upserted ${categories.length} question categories`);
}

async function upsertCuratedQuestions(): Promise<void> {
  const behaviorCategory = await prisma.questionCategory.findUniqueOrThrow({
    where: { slug: 'behavioral' },
  });

  const questions: Prisma.QuestionCreateInput[] = [
    {
      category: { connect: { id: behaviorCategory.id } },
      title: 'Tell me about a time you had to deal with a difficult teammate.',
      difficulty: 'MEDIUM',
      tags: ['star-method', 'conflict-resolution'],
      expectedAnswerHint: 'Use the STAR structure: situation, task, action, result.',
      source: 'CURATED',
    },
    {
      category: { connect: { id: behaviorCategory.id } },
      title: 'Describe a project you are most proud of. What was your role?',
      difficulty: 'EASY',
      tags: ['star-method', 'ownership'],
      expectedAnswerHint: 'Quantify the outcome and be specific about your contribution.',
      source: 'CURATED',
    },
  ];

  for (const question of questions) {
    const existing = await prisma.question.findFirst({
      where: { title: question.title as string },
    });
    if (!existing) {
      await prisma.question.create({ data: question });
    }
  }

  console.log(`[seed] upserted ${questions.length} curated questions`);
}

async function main(): Promise<void> {
  await upsertPlans();
  await upsertCategories();
  await upsertCuratedQuestions();
  console.log('[seed] done');
}

main()
  .catch((err) => {
    console.error('[seed] failed', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
