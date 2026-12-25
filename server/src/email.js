export const emailEnabled = (env = process.env) => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

export async function sendEmail({ to, subject, text }) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Layanan email menolak permintaan (${response.status}).`);
}
