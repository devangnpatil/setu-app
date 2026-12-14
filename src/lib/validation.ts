import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(30)
  .regex(/^[A-Za-z0-9_]+$/, "Use letters, numbers, and underscores only")
  .transform((value) => value.toLowerCase());

export const displayNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(50);

export const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8)
  .max(72)
  .regex(/[a-z]/, "Include a lowercase letter")
  .regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[0-9]/, "Include a number");

export const postSchema = z.object({
  text: z.string().trim().min(1).max(280),
});

export const commentSchema = z.object({
  text: z.string().trim().min(1).max(280),
});

export const articleSchema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(1).max(10_000),
});

export const signupSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  displayName: displayNameSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(32).max(128),
  password: passwordSchema,
});

export const profileSchema = z.object({
  displayName: displayNameSchema,
  bio: z.string().trim().max(160).optional().default(""),
  location: z.string().trim().max(100).optional().default(""),
  website: z
    .string()
    .trim()
    .max(200)
    .optional()
    .default("")
    .refine(
      (value) =>
        value === "" ||
        /^https?:\/\/[^\s]+$/i.test(value),
      "Enter a complete website URL beginning with http:// or https://",
    ),
  workExperience: z.string().trim().max(200).optional().default(""),
  birthdate: z
    .string()
    .optional()
    .default("")
    .refine(
      (value) =>
        value === "" ||
        (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
          !Number.isNaN(Date.parse(value)) &&
          Date.parse(value) <= Date.now()),
      "Enter a valid birthdate",
    ),
});

export const conversationSchema = z.object({
  username: usernameSchema,
});

export const messageSchema = z.object({
  text: z.string().trim().min(1).max(1000),
});

export const callSchema = z.object({
  username: usernameSchema,
  type: z.enum(["voice", "video"]),
});

