import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authorizeCredentials } from "@/lib/auth/authorize";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: { phone: {}, code: {} },
      authorize: authorizeCredentials,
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
