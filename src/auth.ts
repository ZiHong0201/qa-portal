import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { checkPasswordThrottled } from "@/lib/login-limit.server";
import { logLogin, noteSeen } from "@/lib/activity.server";
import type { Role } from "@/generated/prisma/client";

export const { handlers, auth, signIn, signOut, unstable_update: updateSession } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const email = (credentials?.email as string | undefined)?.trim().toLowerCase();
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return null;

        // Counts the attempt, and refuses every password while the account
        // is locked after too many wrong ones.
        if (!(await checkPasswordThrottled(user, password))) return null;

        await logLogin(user);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        return token;
      }
      // The role is read again on every request rather than trusted from
      // login: otherwise a promoted, demoted or revoked account keeps its old
      // role until the cookie expires, and a deleted account stays signed in -
      // as the very account that was deleted, even after its email has been
      // given to a new one. No account behind the token means signed out.
      // The name comes along too, so a rename at /account (saved before
      // updateSession is called) shows in the top bar straight away.
      const current = await prisma.user.findUnique({
        where: { id: token.id as string },
        select: { role: true, name: true, email: true, lastSeenAt: true },
      });
      if (!current) return null;
      // For the activity log: who was on, and on which days.
      await noteSeen({ id: token.id as string, ...current });
      token.role = current.role;
      token.name = current.name;
      token.email = current.email;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as Role;
      return session;
    },
  },
});
