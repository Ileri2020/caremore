import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { normalizeAccountEmail } from "@/lib/account-identity";
import { sendPasswordResetCode } from "@/lib/nodemailer";

const CODE_LIFETIME_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const GENERIC_RESPONSE = {
    message: "If an eligible account exists for that email, a password reset code has been sent.",
};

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
            where: {
                email: { equals: email, mode: "insensitive" },
                password: { not: null },
            },
            select: { id: true, email: true, emailVerified: true },
        });

        if (!account?.email || account.emailVerified === false) {
            return NextResponse.json(GENERIC_RESPONSE);
        }

        const existingRequest = await prisma.passwordResetRequest.findUnique({
            where: { email },
            select: { createdAt: true },
        });
        if (existingRequest && Date.now() - existingRequest.createdAt.getTime() < RESEND_COOLDOWN_MS) {
            return NextResponse.json(GENERIC_RESPONSE);
        }

        const code = randomInt(100000, 1000000).toString();
        const codeHash = await bcrypt.hash(code, 10);
        await prisma.passwordResetRequest.upsert({
            where: { email },
            create: {
                email,
                userId: account.id,
                codeHash,
                expiresAt: new Date(Date.now() + CODE_LIFETIME_MS),
            },
            update: {
                userId: account.id,
                codeHash,
                expiresAt: new Date(Date.now() + CODE_LIFETIME_MS),
                attempts: 0,
                createdAt: new Date(),
            },
        });

        try {
            await sendPasswordResetCode(account.email, code);
        } catch (error) {
            await prisma.passwordResetRequest.deleteMany({
                where: { email, userId: account.id, codeHash },
            });
            console.error("Unable to deliver password reset code:", error);
            return NextResponse.json(
                { error: "The reset code could not be sent right now. Please try again later." },
                { status: 503 },
            );
        }

        return NextResponse.json(GENERIC_RESPONSE);
    } catch (error) {
        console.error("Unable to request password reset:", error);
        return NextResponse.json({ error: "Unable to request a password reset. Please try again." }, { status: 500 });
    }
}
