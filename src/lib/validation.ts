import { z } from "zod";
import { i18n } from "@/lib/i18n";

export const usernameSchema = z
  .string()
  .trim()
  .min(3, i18n.validation.usernameLength)
  .max(30, i18n.validation.usernameLength)
  .regex(
    /^[A-Za-z0-9_]+$/,
    i18n.validation.usernameCharacters,
  )
  .transform((value) => value.toLowerCase());

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, i18n.validation.displayNameRequired)
  .max(50, i18n.validation.displayNameLength);

export const emailSchema = z
  .string()
  .trim()
  .email(i18n.validation.emailInvalid)
  .max(254)
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, i18n.validation.passwordLength)
  .max(72, i18n.validation.passwordLength)
  .regex(/[a-z]/, i18n.validation.passwordLowercase)
  .regex(/[A-Z]/, i18n.validation.passwordUppercase)
  .regex(/[0-9]/, i18n.validation.passwordNumber);

export const postSchema = z
  .object({
    text: z
      .string()
      .trim()
      .max(280, i18n.validation.postLength)
      .default(""),
    mediaUrl: z
      .string()
      .max(1_400_000)
      .refine(
        (value) => {
          if (value === "") return true;
          const prefix = "data:image/webp;base64,";
          if (
            !value.startsWith(prefix) ||
            !/^[A-Za-z0-9+/]+={0,2}$/.test(value.slice(prefix.length))
          ) {
            return false;
          }
          const encoded = value.slice(prefix.length);
          const padding = encoded.endsWith("==")
            ? 2
            : encoded.endsWith("=")
              ? 1
              : 0;
          return encoded.length * 0.75 - padding <= 1_000_000;
        },
        "Post images must be compressed WebP files smaller than 1 MB.",
      )
      .optional(),
  })
  .refine(
    (value) => value.text.length > 0 || Boolean(value.mediaUrl),
    i18n.validation.postLength,
  );

export const commentSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, i18n.validation.commentLength)
    .max(280, i18n.validation.commentLength),
});

export const articleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, i18n.validation.articleTitleLength)
    .max(120, i18n.validation.articleTitleLength),
  body: z
    .string()
    .trim()
    .min(1, i18n.validation.articleBodyLength)
    .max(10_000, i18n.validation.articleBodyLength),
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
      i18n.validation.websiteInvalid,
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
      i18n.validation.birthdateInvalid,
    ),
});

export const conversationSchema = z.object({
  username: usernameSchema,
});

export const messageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, i18n.validation.messageLength)
    .max(1000, i18n.validation.messageLength),
});

export const callSchema = z.object({
  username: usernameSchema,
  type: z.enum(["voice", "video"]),
});

