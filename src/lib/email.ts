import { Resend } from "resend";

const apiKey = process.env.RESEND_API_KEY;
const resend = apiKey ? new Resend(apiKey) : null;
const fromEmail = process.env.RESEND_FROM_EMAIL || "noreply@sindicopro.com.br";

function isEnabled(): boolean {
  if (!resend) {
    console.warn("[email] Resend não configurado (sem RESEND_API_KEY). E-mail ignorado.");
    return false;
  }
  return true;
}

export async function sendMagicLinkEmail(
  to: string,
  name: string,
  magicLink: string
) {
  if (!isEnabled()) return;
  await resend!.emails.send({
    from: `Sindico Pro <${fromEmail}>`,
    to,
    subject: "Seu link de acesso — Sindico Pro",
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <h2 style="color: #0F1E2E; margin-bottom: 8px;">Olá, ${name}!</h2>
        <p style="color: #4A5568; line-height: 1.6;">
          Clique no botão abaixo para acessar o <strong>Sindico Pro</strong>.
          Este link expira em 15 minutos.
        </p>
        <a href="${magicLink}"
           style="display: inline-block; background: #7aaa48; color: white; padding: 12px 32px;
                  border-radius: 12px; text-decoration: none; font-weight: 600; margin: 24px 0;">
          Entrar no Sindico Pro
        </a>
        <p style="color: #A0AEC0; font-size: 13px; margin-top: 24px;">
          Se você não solicitou esse acesso, ignore este e-mail.
        </p>
      </div>
    `,
  });
}

export async function sendWelcomeEmail(to: string, name: string, orgName: string) {
  if (!isEnabled()) return;
  await resend!.emails.send({
    from: `Sindico Pro <${fromEmail}>`,
    to,
    subject: `Bem-vindo ao Sindico Pro — ${orgName}`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <h2 style="color: #0F1E2E;">Bem-vindo, ${name}!</h2>
        <p style="color: #4A5568; line-height: 1.6;">
          Sua conta no <strong>Sindico Pro</strong> está pronta.
          A organização <strong>${orgName}</strong> já foi criada com um trial de 7 dias
          com acesso a todas as funcionalidades.
        </p>
        <p style="color: #4A5568; line-height: 1.6;">
          Comece cadastrando seus empreendimentos e registrando sua primeira vistoria!
        </p>
        <a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard"
           style="display: inline-block; background: #7aaa48; color: white; padding: 12px 32px;
                  border-radius: 12px; text-decoration: none; font-weight: 600; margin: 24px 0;">
          Acessar o painel
        </a>
      </div>
    `,
  });
}

export async function sendInviteEmail(
  to: string,
  inviterName: string,
  orgName: string,
  inviteLink: string
) {
  if (!isEnabled()) return;
  await resend!.emails.send({
    from: `Sindico Pro <${fromEmail}>`,
    to,
    subject: `${inviterName} te convidou para o Sindico Pro`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <h2 style="color: #0F1E2E;">Você foi convidado!</h2>
        <p style="color: #4A5568; line-height: 1.6;">
          <strong>${inviterName}</strong> te convidou para a organização
          <strong>${orgName}</strong> no Sindico Pro.
        </p>
        <a href="${inviteLink}"
           style="display: inline-block; background: #7aaa48; color: white; padding: 12px 32px;
                  border-radius: 12px; text-decoration: none; font-weight: 600; margin: 24px 0;">
          Aceitar convite
        </a>
        <p style="color: #A0AEC0; font-size: 13px; margin-top: 24px;">
          Este convite expira em 48 horas.
        </p>
      </div>
    `,
  });
}
