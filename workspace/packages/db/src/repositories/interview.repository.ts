import type { Prisma, InterviewEngineSession, InterviewEngineQuestion, InterviewEngineAnswer } from '@prisma/client';

import { prisma } from '../client';

type DbClient = Prisma.TransactionClient | typeof prisma;

export class InterviewRepository {
  createSession(data: Prisma.InterviewEngineSessionCreateInput, client: DbClient = prisma): Promise<InterviewEngineSession> {
    return client.interviewEngineSession.create({ data });
  }

  findById(id: string, client: DbClient = prisma): Promise<InterviewEngineSession | null> {
    return client.interviewEngineSession.findFirst({ where: { id, deletedAt: null } });
  }

  findByUser(userId: string, client: DbClient = prisma): Promise<InterviewEngineSession[]> {
    return client.interviewEngineSession.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  update(id: string, data: Prisma.InterviewEngineSessionUpdateInput, client: DbClient = prisma): Promise<InterviewEngineSession> {
    return client.interviewEngineSession.update({ where: { id }, data });
  }

  softDelete(id: string, client: DbClient = prisma): Promise<void> {
    return client.interviewEngineSession
      .update({ where: { id }, data: { deletedAt: new Date() } })
      .then(() => undefined);
  }

  createQuestion(data: Prisma.InterviewEngineQuestionCreateInput, client: DbClient = prisma): Promise<InterviewEngineQuestion> {
    return client.interviewEngineQuestion.create({ data });
  }

  findQuestionById(id: string, client: DbClient = prisma): Promise<InterviewEngineQuestion | null> {
    return client.interviewEngineQuestion.findFirst({ where: { id } });
  }

  findQuestionsBySession(sessionId: string, client: DbClient = prisma): Promise<InterviewEngineQuestion[]> {
    return client.interviewEngineQuestion.findMany({
      where: { sessionId },
      orderBy: { orderIndex: 'asc' },
    });
  }

  updateQuestion(id: string, data: Prisma.InterviewEngineQuestionUpdateInput, client: DbClient = prisma): Promise<InterviewEngineQuestion> {
    return client.interviewEngineQuestion.update({ where: { id }, data });
  }

  createAnswer(data: Prisma.InterviewEngineAnswerCreateInput, client: DbClient = prisma): Promise<InterviewEngineAnswer> {
    return client.interviewEngineAnswer.create({ data });
  }

  findAnswerBySessionQuestionId(sessionQuestionId: string, client: DbClient = prisma): Promise<InterviewEngineAnswer | null> {
    return client.interviewEngineAnswer.findFirst({ where: { sessionQuestionId } });
  }

  updateAnswer(id: string, data: Prisma.InterviewEngineAnswerUpdateInput, client: DbClient = prisma): Promise<InterviewEngineAnswer> {
    return client.interviewEngineAnswer.update({ where: { id }, data });
  }
}