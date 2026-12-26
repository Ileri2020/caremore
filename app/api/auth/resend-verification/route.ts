import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { normalizeAccountEmail } from "@/lib/account-identity";
import { sendEmailVerificationCode } from "@/lib/nodemailer";

const CODE_LIFETIME_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
    let body: Record<string, unknown>;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const email = typeof body.email === "string" ? normalizeAccountEmail(body.email) : null;
    if (!email) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

    try {
        const account = await prisma.user.findFirst({
            where: { email, emailVerified: false, password: { not: null } },
            select: { id: true, name: true, email: true, phone: true, password: true },
        });
        const pending = await prisma.emailVerificationRequest.findUnique({ where: { email } });

        if (!account?.password && !pending) {
            return NextResponse.json({ message: "If this email needs verification, a code has been sent." });
        }

        if (pending && Date.now() - pending.createdAt.getTime() < 60_000) {
            return NextResponse.json({ error: "Please wait a minute before requesting another code." }, { status: 429 });
        }

        const code = randomInt(100000, 1000000).toString();
        const codeHash = await bcrypt.hash(code, 10);
        const passwordHash = account?.password ?? pending?.passwordHash;
        if (!passwordHash) {
            throw new Error("Cannot issue verification code without a password hash.");
        }
        await prisma.emailVerificationRequest.upsert({
            where: { email },
            create: {
                email,
                accountId: account?.id,
                name: account?.name || pending?.name || "Customer",
                phone: account?.phone || pending?.phone,
                passwordHash,
                codeHash,
                expiresAt: new Date(Date.now() + CODE_LIFETIME_MS),
            },
            update: {
                accountId: account?.id,
                name: account?.name || pending?.name || "Customer",
                phone: account?.phone || pending?.phone,
                passwordHash,
                codeHash,
                expiresAt: new Date(Date.now() + CODE_LIFETIME_MS),
                attempts: 0,
                createdAt: new Date(),
            },
        });

        try {
            await sendEmailVerificationCode(email, code);
        } catch (error) {
            await prisma.emailVerificationRequest.delete({ where: { email } });
            console.error("Unable to deliver email verification code:", error);
            return NextResponse.json({ error: "Email verification could not be sent. Please try again later." }, { status: 503 });
        }

        return NextResponse.json({ message: "If this email needs verification, a code has been sent." });
    } catch (error) {
        console.error("Unable to request email verification:", error);
        return NextResponse.json({ error: "Unable to request email verification. Please try again." }, { status: 500 });
    }
}
