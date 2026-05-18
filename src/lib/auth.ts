import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { getCollection, mapDoc } from "@/lib/mongodb";
import bcrypt from "bcryptjs";

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    // ── Email + Password ─────────────────────────────────────────────────────
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const usersCollection = await getCollection("User");
        const rawUser = await usersCollection.findOne({ email: credentials.email as string });
        const user = mapDoc(rawUser);

        if (!user || !user.passwordHash) return null;

        const passwordValid = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        );

        if (!passwordValid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          title: user.title,
          departmentId: user.departmentId,
          managerId: user.managerId,
          managerName: user.managerName,
          adAvatar: user.adAvatar,
        };
      },
    }),

    // ── Microsoft Entra ID (Azure AD) SSO ────────────────────────────────────
    ...(process.env.AZURE_AD_CLIENT_ID
      ? [
          MicrosoftEntraID({
            clientId: process.env.AZURE_AD_CLIENT_ID!,
            clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
            issuer: `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID ?? "common"}/v2.0`,
            authorization: {
              params: {
                scope: "openid profile email User.Read",
               },
             },
           }),
         ]
       : []),
   ],

  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.title = (user as any).title;
        token.departmentId = (user as any).departmentId;
        token.managerId = (user as any).managerId;
        token.managerName = (user as any).managerName;
        token.adAvatar = (user as any).adAvatar;
      }

      // On first SSO sign-in, enrich token from DB user record
      if (account?.provider !== "credentials" && token.email) {
        const usersCollection = await getCollection("User");
        const rawUser = await usersCollection.findOne({ email: token.email as string });
        const dbUser = mapDoc(rawUser);
        if (dbUser) {
          token.id = dbUser.id;
          token.role = dbUser.role;
          token.title = dbUser.title ?? undefined;
          token.departmentId = dbUser.departmentId ?? undefined;
          token.managerId = dbUser.managerId ?? undefined;
          token.managerName = dbUser.managerName ?? undefined;
          token.adAvatar = dbUser.adAvatar ?? undefined;
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id as string;
        (session.user as any).role = token.role as string;
        (session.user as any).title = token.title as string;
        (session.user as any).departmentId = token.departmentId as string;
        (session.user as any).managerId = token.managerId as string;
        (session.user as any).managerName = token.managerName as string;
        (session.user as any).adAvatar = token.adAvatar as string;
      }
      return session;
    },

    async signIn({ user, account, profile }) {
      // Auto-provision SSO users who don't exist in DB yet
      if (account?.provider && account.provider !== "credentials" && user.email) {
        const usersCollection = await getCollection("User");
        const existingUser = await usersCollection.findOne({ email: user.email });
        if (!existingUser) {
          // If the user record exists but wasn't fully set up (unlikely if they didn't exist at all,
          // but if they exist we update, if they don't we insert a default record)
          await usersCollection.updateOne(
            { email: user.email },
            {
              $set: {
                role: "Employee",
                title: "Corporate Associate",
                adAvatar: user.name?.substring(0, 2).toUpperCase() ?? "??",
              }
            },
            { upsert: true }
          );
        }
      }
      return true;
    },
  },
});
