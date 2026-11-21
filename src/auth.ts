import { and, desc, eq, gt, isNull } from "drizzle-orm";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { encryptPhone, hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { verifyOtp } from "@/lib/auth/otp";
import { getDb } from "@/lib/db";
import { invites, memberships, otpCodes, users } from "@/lib/db/schema";

const credentialsSchema = z.object({
  phone: z.string().min(8).max(20),
  code: z.string().length(6),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: { phone: {}, code: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const phone = normalizePhone(parsed.data.phone);
        const phoneHash = hashPhone(phone);
        const db = getDb();

        const otp = (
          await db
            .select()
            .from(otpCodes)
            .where(eq(otpCodes.phoneHash, phoneHash))
            .orderBy(desc(otpCodes.createdAt))
            .limit(1)
        )[0];
        if (!otp) return null;

        const result = verifyOtp(otp, phoneHash, parsed.data.code);
        if (!result.ok) {
          await db
            .update(otpCodes)
            .set({ attempts: otp.attempts + 1 })
            .where(eq(otpCodes.id, otp.id));
          return null;
        }

        const invite = (
          await db
            .select()
            .from(invites)
            .where(
              and(
                eq(invites.phoneHash, phoneHash),
                isNull(invites.usedAt),
                gt(invites.expiresAt, new Date()),
              ),
            )
            .limit(1)
        )[0];
        if (!invite) return null;

        await db.update(otpCodes).set({ consumedAt: new Date() }).where(eq(otpCodes.id, otp.id));
        await db.update(invites).set({ usedAt: new Date() }).where(eq(invites.id, invite.id));

        let userId = (
          await db.select({ id: users.id }).from(users).where(eq(users.phoneHash, phoneHash)).limit(1)
        )[0]?.id;
        if (!userId) {
          userId = (
            await db
              .insert(users)
              .values({ phoneEnc: encryptPhone(phone), phoneHash, displayName: "Warga" })
              .returning({ id: users.id })
          )[0].id;
        }

        await db
          .insert(memberships)
          .values({ communityId: invite.communityId, userId, role: "MEMBER", status: "ACTIVE" })
          .onConflictDoNothing();

        return { id: userId, name: "Warga", locale: "id" };
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/masuk" },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.locale = "locale" in user && typeof user.locale === "string" ? user.locale : "id";
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = typeof token.userId === "string" ? token.userId : "";
      session.user.locale = typeof token.locale === "string" ? token.locale : "id";
      return session;
    },
  },
});
