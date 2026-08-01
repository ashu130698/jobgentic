import { z } from 'zod';

import { ExperienceLevels } from '../enums.types';

const experienceLevelSchema = z.enum(ExperienceLevels);

export const updateProfileSchema = z.object({
  headline: z.string().trim().max(200).optional(),
  experienceLevel: experienceLevelSchema.optional(),
  currentRole: z.string().trim().max(120).optional(),
  targetRoles: z.array(z.string().trim().max(120)).max(10).optional(),
  skills: z.array(z.string().trim().max(60)).max(30).optional(),
  bio: z.string().trim().max(2000).optional(),
  timezone: z.string().trim().max(50).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const profileResponseSchema = z.object({
  headline: z.string().nullable(),
  experienceLevel: experienceLevelSchema.nullable(),
  currentRole: z.string().nullable(),
  targetRoles: z.array(z.string()),
  skills: z.array(z.string()),
  bio: z.string().nullable(),
  timezone: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ProfileResponse = z.infer<typeof profileResponseSchema>;
