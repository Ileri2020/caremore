import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { normalizeAccountEmail } from "@/lib/account-identity";

const MAX_VERIFICATION_ATTEMPTS = 5;

export async function POST(request: Request) {
    try {
        let body: Record<string, unknown>;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
        }
        const email = typeof body.email === "string" ? normalizeAccountEmail(body.email) : null;
        const code = typeof body.code === "string" ? body.code.trim() : "";

        if (!email || !/^\d{6}$/.test(code)) {
            return NextResponse.json({ error: "Enter the email address and six-digit verification code." }, { status: 400 });
        }

        const pending = await prisma.emailVerificationRequest.findUnique({ where: { email } });
        if (!pending) {
            return NextResponse.json({ error: "This verification request is invalid or has expired. Please sign up again." }, { status: 400 });
        }

        if (pending.expiresAt <= new Date() || pending.attempts >= MAX_VERIFICATION_ATTEMPTS) {
            await prisma.emailVerificationRequest.delete({ where: { id: pending.id } });
            return NextResponse.json({ error: "This verification code has expired. Please sign up again." }, { status: 400 });
        }

        const isValid = await bcrypt.compare(code, pending.codeHash);
        if (!isValid) {
            const attempts = pending.attempts + 1;
            await prisma.emailVerificationRequest.update({
                where: { id: pending.id },
                data: { attempts },
            });
            return NextResponse.json(
                { error: attempts >= MAX_VERIFICATION_ATTEMPTS ? "Too many attempts. Please sign up again." : "The verification code is incorrect." },
                { status: 400 },
            );
        }

        const user = pending.accountId
            ? await prisma.user.update({
                where: { id: pending.accountId },
                data: { emailVerified: true },
                select: { id: true, name: true, email: true, phone: true, role: true },
            })
            : await prisma.user.create({
                data: {
                    name: pending.name,
                    email: pending.email,
                    phone: pending.phone,
                    contact: pending.phone,
                    password: pending.passwordHash,
                    emailVerified: true,
                    role: "customer",
                },
                select: { id: true, name: true, email: true, phone: true, role: true },
            });

        await prisma.emailVerificationRequest.delete({ where: { id: pending.id } });
        return NextResponse.json({ user, verified: true }, { status: 201 });
    } catch (error) {
        console.error("Email verification failed:", error);
        return NextResponse.json({ error: "Unable to verify the email address. Please try again." }, { status: 500 });
    }
}
