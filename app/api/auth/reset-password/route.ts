import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { normalizeAccountEmail } from "@/lib/account-identity";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;
const MAX_VERIFICATION_ATTEMPTS = 5;

export async function POST(request: Request) {
    let body: Record<string, unknown>;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const email = typeof body.email === "string" ? normalizeAccountEmail(body.email) : null;
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    if (!email || !/^\d{6}$/.test(code)) {
        return NextResponse.json({ error: "Enter the email address and six-digit reset code." }, { status: 400 });
    }
    if (password !== confirmPassword) {
        return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }
    if (
        password.length < PASSWORD_MIN_LENGTH ||
        Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES
    ) {
        return NextResponse.json(
            { error: "Password must be at least 8 characters and no more than 72 UTF-8 bytes." },
            { status: 400 },
        );
    }

    try {
        const resetRequest = await prisma.passwordResetRequest.findUnique({ where: { email } });
        if (!resetRequest) {
            return NextResponse.json({ error: "This reset code is invalid or has expired. Request a new code." }, { status: 400 });
        }

        if (resetRequest.expiresAt <= new Date() || resetRequest.attempts >= MAX_VERIFICATION_ATTEMPTS) {
            await prisma.passwordResetRequest.delete({ where: { id: resetRequest.id } });
            return NextResponse.json({ error: "This reset code has expired. Request a new code." }, { status: 400 });
        }

        const isValid = await bcrypt.compare(code, resetRequest.codeHash);
        if (!isValid) {
            const attempts = resetRequest.attempts + 1;
            await prisma.passwordResetRequest.update({
                where: { id: resetRequest.id },
                data: { attempts },
            });
            return NextResponse.json(
                { error: attempts >= MAX_VERIFICATION_ATTEMPTS ? "Too many attempts. Request a new code." : "The reset code is incorrect." },
                { status: 400 },
            );
        }

        const consumed = await prisma.passwordResetRequest.deleteMany({
            where: {
                id: resetRequest.id,
                codeHash: resetRequest.codeHash,
                attempts: resetRequest.attempts,
            },
        });
        if (consumed.count !== 1) {
            return NextResponse.json({ error: "This reset code is no longer valid. Request a new code." }, { status: 400 });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const updated = await prisma.user.updateMany({
            where: {
                id: resetRequest.userId,
                password: { not: null },
            },
            data: { password: passwordHash },
        });
        if (updated.count !== 1) {
            return NextResponse.json({ error: "This account can no longer reset its password." }, { status: 400 });
        }

        return NextResponse.json({ message: "Password reset successfully. You can now sign in." });
    } catch (error) {
        console.error("Password reset failed:", error);
        return NextResponse.json({ error: "Unable to reset the password. Please try again." }, { status: 500 });
    }
}
