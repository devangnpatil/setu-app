import { compare } from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { getDb } from "@/lib/db";
import { ensureGoogleUser } from "@/lib/google-user";
import { loginSchema } from "@/lib/validation";
import type { UserDocument } from "@/lib/types";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const db = await getDb();
        const user = await db.collection<UserDocument>("users").findOne({
          email: parsed.data.email,
        });

        if (
          !user ||
          !user.passwordHash ||
          !(await compare(parsed.data.password, user.passwordHash))
        ) {
          return null;
        }

        return {
          id: user._id.toString(),
          email: user.email,
          name: user.displayName,
          username: user.username,
        };
      },
    }),
    Google,
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;
      if (
        !user.email ||
        profile?.email_verified !== true ||
        !account.providerAccountId
      ) {
        return false;
      }

      const googleUser = await ensureGoogleUser(
        user,
        account.providerAccountId,
      );
      user.id = googleUser?._id.toString();
      user.username = googleUser?.username;
      return Boolean(googleUser);
    },
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
      }
      if (trigger === "update" && session) {
        token.username = session.username;
        token.name = session.name;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.username = token.username as string;
        session.user.name = token.name;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
});

