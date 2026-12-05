import { Resend } from "resend";
import { formatExpiry } from "./invitation";

// Server-only: imported by Server Actions, never by Client Components.

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

type InvitationEmail = {
  to: string;
  parentName: string;
  kidName: string;
  code: string;
  expiresAt: Date | string;
};

export async function sendInvitationEmail({
  to,
  parentName,
  kidName,
  code,
  expiresAt,
}: InvitationEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not set");
  }

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const activateUrl = `${appUrl}/active-account?code=${encodeURIComponent(code)}`;
  const expiry = formatExpiry(expiresAt);
  const safeParent = escapeHtml(parentName);
  const safeKid = escapeHtml(kidName);

  const html = `<!DOCTYPE html>
<html lang="es">
<body style="margin:0;padding:0;background:#F6ECDF;font-family:'Nunito',Helvetica,Arial,sans-serif;color:#3F362E;">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px;">
    <div style="background:#FBF4EC;border:1px solid #ECE0D0;border-radius:24px;overflow:hidden;">
      <div style="background:#D9583C;padding:22px 28px;">
        <div style="font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:.3px;">OpenDayCare</div>
      </div>
      <div style="padding:30px 28px;">
        <p style="margin:0 0 14px;font-size:16px;">Hola ${safeParent},</p>
        <p style="margin:0 0 22px;font-size:15px;line-height:1.6;">
          Te invitaron a seguir el día de <strong>${safeKid}</strong> en OpenDayCare.
          Activá tu cuenta para ver su feed.
        </p>
        <div style="text-align:center;margin:0 0 24px;">
          <a href="${activateUrl}" style="display:inline-block;background:#D9583C;color:#FFFFFF;text-decoration:none;font-weight:800;font-size:15px;padding:14px 28px;border-radius:14px;">
            Activar mi cuenta
          </a>
        </div>
        <div style="background:#FBF1D6;border:1.5px dashed #E6D08A;border-radius:16px;padding:18px;text-align:center;margin:0 0 20px;">
          <div style="font-size:11px;font-weight:800;letter-spacing:.7px;color:#A88526;margin-bottom:8px;">TU CÓDIGO</div>
          <div style="font-size:32px;font-weight:800;letter-spacing:7px;color:#8A7234;">${code}</div>
          <div style="font-size:13px;color:#A88526;margin-top:6px;">Vence el ${expiry}</div>
        </div>
        <p style="margin:0;font-size:13px;line-height:1.6;color:#7A6E62;">
          Si el botón no funciona, ingresá el código manualmente en
          <a href="${activateUrl}" style="color:#D9583C;">${activateUrl}</a>.
        </p>
      </div>
    </div>
  </div>
</body>
</html>`;

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM ?? "onboarding@resend.dev",
    to,
    subject: `${kidName.replace(/[\r\n]+/g, " ")} te espera en OpenDayCare`,
    html,
  });

  if (error) {
    throw new Error(error.message);
  }
}
