import { Resend } from "resend";

let resendClient: Resend | null = null;

if (process.env.RESEND_API_KEY) {
  resendClient = new Resend(process.env.RESEND_API_KEY);
}

export const emailSender = process.env.EMAIL_FROM || "nao-responda@plantaogo.com";

export async function sendAccessApprovedEmail(email: string, name: string) {
  const subject = "PlantãoGo - Acesso aprovado";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #2563eb;">Acesso aprovado</h2>
      <p>Olá <strong>${name}</strong>,</p>
      <p>Sua solicitação de acesso ao PlantãoGo foi aprovada.</p>
      <p>Você já pode entrar usando o e-mail cadastrado e a senha que escolheu na solicitação.</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
      <p style="font-size: 12px; color: #6b7280;">Equipe PlantãoGo</p>
    </div>
  `;

  if (resendClient) {
    try {
      const { error } = await resendClient.emails.send({
        from: `PlantãoGo <${emailSender}>`,
        to: email,
        subject,
        html,
      });
      if (error) throw new Error(`Falha ao enviar email: ${error.message}`);
    } catch (e) {
      console.error("[Email Exception]", e);
    }
  } else {
    console.log("=========================================");
    console.log("[SIMULAÇÃO DE EMAIL]");
    console.log(`Para: ${email}`);
    console.log(`Assunto: ${subject}`);
    console.log("Acesso aprovado com senha definida pelo usuário.");
    console.log("=========================================");
  }
}

export async function sendWelcomeEmail(email: string, name: string, tempPassword: string) {
  const subject = "Bem-vindo ao PlantãoGo - Sua senha de acesso";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #2563eb;">Bem-vindo ao PlantãoGo!</h2>
      <p>Olá <strong>${name}</strong>,</p>
      <p>Sua conta foi criada/aprovada com sucesso. Abaixo estão as suas credenciais de acesso temporárias:</p>
      
      <div style="background-color: #f3f4f6; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0;"><strong>Email:</strong> ${email}</p>
        <p style="margin: 8px 0 0 0;"><strong>Senha temporária:</strong> <span style="font-family: monospace; background: #e5e7eb; padding: 2px 6px; border-radius: 4px;">${tempPassword}</span></p>
      </div>

      <p>Recomendamos que você altere sua senha no primeiro acesso.</p>
      <p>Se você não solicitou este acesso, por favor ignore este email.</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
      <p style="font-size: 12px; color: #6b7280;">Equipe PlantãoGo</p>
    </div>
  `;

  if (resendClient) {
    try {
      const { error } = await resendClient.emails.send({
        from: `PlantãoGo <${emailSender}>`,
        to: email,
        subject,
        html,
      });
      if (error) {
        console.error("[Email Error]", error);
        throw new Error(`Falha ao enviar email: ${error.message}`);
      }
    } catch (e) {
      console.error("[Email Exception]", e);
      // Opcional: throw e; se quiser que falhe a criação, mas geralmente apenas logamos
    }
  } else {
    // Fallback para desenvolvimento local caso a chave não esteja configurada
    console.log("=========================================");
    console.log("[SIMULAÇÃO DE EMAIL]");
    console.log(`Para: ${email}`);
    console.log(`Assunto: ${subject}`);
    console.log(`Senha Gerada: ${tempPassword}`);
    console.log("=========================================");
  }
}
