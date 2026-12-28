require("dotenv").config({ path: ".env.local" });
require("dotenv").config({ path: ".env" });

const nodemailer = require("nodemailer");

const recipient = "adepojuololade2020@gmail.com";
const sender = process.env.GMAIL || process.env.GOOGLE_EMAIL;
const appPassword = process.env.GOOGLE_APP_PASSWORD;

async function main() {
  if (!sender || !appPassword) {
    throw new Error("Gmail delivery is not configured. Set GMAIL or GOOGLE_EMAIL and GOOGLE_APP_PASSWORD.");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: sender, pass: appPassword },
  });

  console.log("Checking Gmail SMTP connection...");
  await transporter.verify();
  console.log("SMTP connection verified. Sending test message...");

  const result = await transporter.sendMail({
    from: `"Caremore Pharmacy" <${sender}>`,
    to: recipient,
    subject: "Caremore Pharmacy email verification delivery test",
    text: "This is a test message to check whether Caremore Pharmacy can deliver email to your Gmail inbox. It is not an account verification code.",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
        <h1 style="font-size: 22px;">Email delivery test</h1>
        <p>This message checks whether Caremore Pharmacy can deliver email to your Gmail inbox.</p>
        <p>This is not an account verification code.</p>
      </div>
    `,
  });

  console.log(`Test email accepted by Gmail for ${recipient}.`);
  console.log(`Message ID: ${result.messageId}`);
}

main().catch((error) => {
  console.error("Email test failed:", error.message);
  process.exitCode = 1;
});
