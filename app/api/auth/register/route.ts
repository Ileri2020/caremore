import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { normalizeAccountEmail, normalizeAccountPhone } from "@/lib/account-identity";
import { sendEmailVerificationCode } from "@/lib/nodemailer";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;
const VERIFICATION_LIFETIME_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
    try {
        let body: Record<string, unknown>;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
        }
        const name = typeof body.name === "string" ? body.name.trim() : "";
        const rawEmail = typeof body.email === "string" ? body.email : "";
        const rawPhone = typeof body.phone === "string" ? body.phone : "";
        const password = typeof body.password === "string" ? body.password : "";
        const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

        if (password !== confirmPassword) {
            return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
        }

        if (!name || name.length > 120 || !password ||
            password.length < PASSWORD_MIN_LENGTH || Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) {
            return NextResponse.json(
                { error: "Enter your name and a password of at least 8 characters and no more than 72 UTF-8 bytes." },
                { status: 400 },
            );
        }

        const email = rawEmail.trim() ? normalizeAccountEmail(rawEmail) : null;
        const phone = rawPhone.trim() ? normalizeAccountPhone(rawPhone) : null;

        if ((rawEmail.trim() && !email) || (rawPhone.trim() && !phone) || (!email && !phone)) {
            return NextResponse.json(
                { error: "Enter a valid email address or phone number." },
                { status: 400 },
            );
        }

        const existingUser = await prisma.user.findFirst({
            where: {
                OR: [
                    ...(email ? [{ email }] : []),
                    ...(phone ? [{ phone }] : []),
                ],
            },
            select: { id: true },
        });
        if (existingUser) {
            return NextResponse.json({ error: "An account with that email or phone already exists." }, { status: 409 });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        if (!email) {
            const user = await prisma.user.create({
                data: {
                    name,
                    phone,
                    contact: phone,
                    password: passwordHash,
                    role: "customer",
                },
                select: { id: true, name: true, phone: true, role: true },
            });
            return NextResponse.json({ user, requiresEmailVerification: false }, { status: 201 });
        }

        if (phone) {
            const pendingPhone = await prisma.emailVerificationRequest.findFirst({
                where: { phone, NOT: { email } },
                select: { id: true },
            });
            if (pendingPhone) {
                return NextResponse.json({ error: "That phone number is already being used for another signup." }, { status: 409 });
            }
        }

        const existingRequest = await prisma.emailVerificationRequest.findUnique({ where: { email } });
        if (existingRequest && Date.now() - existingRequest.createdAt.getTime() < 60_000) {
            return NextResponse.json({ error: "Please wait a minute before requesting another verification code." }, { status: 429 });
        }

        const code = randomInt(100000, 1000000).toString();
        const codeHash = await bcrypt.hash(code, 10);
        const expiresAt = new Date(Date.now() + VERIFICATION_LIFETIME_MS);

        await prisma.emailVerificationRequest.upsert({
            where: { email },
            create: { email, name, phone, passwordHash, codeHash, expiresAt },
            update: { name, phone, passwordHash, codeHash, expiresAt, attempts: 0, createdAt: new Date() },
        });

        try {
            await sendEmailVerificationCode(email, code);
        } catch (error) {
            await prisma.emailVerificationRequest.delete({ where: { email } });
            console.error("Unable to deliver email verification code:", error);
            return NextResponse.json({ error: "Email verification could not be sent. Please try again later." }, { status: 503 });
        }
        return NextResponse.json(
            { email, requiresEmailVerification: true, message: "A verification code has been sent to your email." },
            { status: 201 },
        );
    } catch (error) {
        if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
            return NextResponse.json({ error: "An account with that email or phone already exists." }, { status: 409 });
        }
        console.error("Registration failed:", error);
        return NextResponse.json({ error: "Unable to complete registration. Please try again." }, { status: 500 });
    }
}
