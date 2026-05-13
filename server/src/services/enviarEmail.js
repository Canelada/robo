const nodemailer = require('nodemailer');

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error('SMTP requer SMTP_HOST, SMTP_USER e SMTP_PASS');
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: { user, pass },
  });
}

async function enviarComAnexo({
  para,
  assunto,
  texto,
  arquivoAnexo,
  bufferAnexo,
  nomeArquivo,
}) {
  const transporter = createTransporter();
  const destinatarios = Array.isArray(para) ? para : String(para).split(',');

  const attachments = [];
  if (bufferAnexo && nomeArquivo) {
    attachments.push({ filename: nomeArquivo, content: bufferAnexo });
  }
  if (arquivoAnexo) {
    attachments.push({ path: arquivoAnexo, filename: nomeArquivo });
  }

  return transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: destinatarios.map((email) => email.trim()).filter(Boolean),
    subject: assunto,
    text: texto,
    attachments,
  });
}

module.exports = { enviarComAnexo };
