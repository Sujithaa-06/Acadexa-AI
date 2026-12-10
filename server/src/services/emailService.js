const nodemailer = require('nodemailer');

/**
 * Creates and configures the nodemailer transporter
 */
const createTransporter = () => {
  // Support custom SMTP
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  // Support direct Gmail App Password
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASS) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASS,
      },
    });
  }

  return null;
};

/**
 * Send Email Verification OTP
 * @param {string} toEmail
 * @param {string} name
 * @param {string} otp
 * @returns {Promise<{ success: boolean, delivered: boolean, devOtp?: string }>}
 */
const sendVerificationEmail = async (toEmail, name, otp) => {
  const fromAddress = process.env.EMAIL_FROM || process.env.SMTP_USER || process.env.GMAIL_USER || 'no-reply@kec.ac.in';
  const transporter = createTransporter();

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #0f172a; }
        .card { max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 36px 32px; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05); }
        .logo { text-align: center; margin-bottom: 24px; }
        .logo-title { font-size: 24px; font-weight: 800; color: #4338ca; letter-spacing: -0.5px; margin: 0; }
        .logo-subtitle { font-size: 12px; font-weight: 600; color: #64748b; margin-top: 4px; }
        .divider { height: 1px; background: #e2e8f0; margin: 24px 0; }
        .greeting { font-size: 16px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
        .message { font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
        .otp-box { background: #f1f5f9; border: 2px dashed #6366f1; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 24px; }
        .otp-code { font-family: 'Courier New', Courier, monospace; font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #4338ca; margin: 0; }
        .expiry { font-size: 12px; color: #64748b; margin-top: 8px; }
        .footer { font-size: 12px; line-height: 1.5; color: #94a3b8; text-align: center; margin-top: 28px; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="logo">
          <h1 class="logo-title">Kongu Engineering College</h1>
          <div class="logo-subtitle">Academic Intelligence & Operations Platform</div>
        </div>
        <div class="divider"></div>
        <div class="greeting">Hello ${name || 'User'},</div>
        <div class="message">
          Thank you for registering on the Academic Intelligence Platform. To complete your account registration and verify your email address, please enter the one-time verification code below:
        </div>
        <div class="otp-box">
          <div class="otp-code">${otp}</div>
          <div class="expiry">This verification code expires in 15 minutes.</div>
        </div>
        <div class="message" style="font-size: 13px; color: #64748b;">
          If you did not request this verification code, please ignore this email or contact support if you suspect unauthorized activity.
        </div>
        <div class="divider"></div>
        <div class="footer">
          Kongu Engineering College &copy; ${new Date().getFullYear()} — Operations & Scheduling Division.<br/>
          This is an automated system notification.
        </div>
      </div>
    </body>
    </html>
  `;

  const textContent = `Kongu Engineering College - Academic Operations\n\nHello ${name || 'User'},\n\nYour 6-digit email verification code is: ${otp}\n\nThis code expires in 15 minutes.\n\nIf you did not request this, please disregard.`;

  console.log(`\n==================================================`);
  console.log(`📧 [EMAIL SERVICE] Verification OTP for ${toEmail}: [ ${otp} ]`);
  console.log(`==================================================\n`);

  if (!transporter) {
    console.log(`ℹ️ [EMAIL SERVICE] No SMTP credentials configured. Running in development verification mode.`);
    return {
      success: true,
      delivered: false,
      devOtp: otp,
      message: 'Verification code generated (development mode).',
    };
  }

  try {
    const info = await transporter.sendMail({
      from: `"KEC Academic Operations" <${fromAddress}>`,
      to: toEmail,
      subject: `Your KEC Verification Code: ${otp}`,
      text: textContent,
      html: htmlContent,
    });

    console.log(`✅ [EMAIL SERVICE] Email delivered successfully to ${toEmail}: ${info.messageId}`);
    return {
      success: true,
      delivered: true,
      devOtp: otp,
      messageId: info.messageId,
    };
  } catch (err) {
    console.error(`❌ [EMAIL SERVICE] Failed to deliver email to ${toEmail}:`, err.message);
    // Return devOtp as fallback so user can still complete verification without server crash
    return {
      success: true,
      delivered: false,
      devOtp: otp,
      error: err.message,
    };
  }
};

module.exports = { sendVerificationEmail };
