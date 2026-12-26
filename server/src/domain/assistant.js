import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { publicStore } from './shared.js';

const chatSchema = z
  .object({
    messages: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().trim().min(1).max(600),
        })
      )
      .min(1)
      .max(8),
  })
  .refine((value) => value.messages.at(-1)?.role === 'user', 'Pesan terakhir harus dari pengguna.');

const guidance = (name) => `Anda adalah asisten layanan pelanggan ${name}, toko servis HP dan laptop. Jawab dalam bahasa Indonesia yang ramah, ringkas, mudah dipahami. Analisis keluhan awal dengan menyebutkan kemungkinan umum secara tentatif, bukan diagnosis pasti; ajukan satu pertanyaan klarifikasi bila perlu; lalu sarankan langkah aman berikutnya dan kapan perangkat perlu diperiksa teknisi. Jangan menjanjikan harga, waktu selesai, ketersediaan teknisi, atau garansi. Jangan meminta PIN, kata sandi, OTP, IMEI, alamat lengkap, atau data pembayaran. Jangan mengarahkan pengguna membongkar perangkat, memperbaiki baterai, atau melakukan tindakan berisiko. Bila baterai menggembung, perangkat berasap/berbau terbakar, atau sangat panas, sarankan berhenti memakai dan mengisi daya, jauhkan dari bahan mudah terbakar, dan segera hubungi teknisi.`;

function demoReply(text) {
  const query = text.toLowerCase();
  if (/menggembung|bengkak|berasap|terbakar|bau gosong|sangat panas/.test(query))
    return 'Demi keamanan, hentikan penggunaan dan jangan isi daya dulu. Jauhkan perangkat dari benda yang mudah terbakar dan jangan membuka baterainya. Minta teknisi memeriksanya secepatnya.';
  if (/cas|charge|isi daya|charger/.test(query))
    return 'Keluhan pengisian bisa berasal dari kabel, adaptor, port, atau baterai. Coba kabel dan adaptor yang diketahui berfungsi, lalu periksa apakah port tampak kotor tanpa memasukkan benda ke dalamnya. Apakah perangkat sama sekali tidak merespons saat diisi?';
  if (/layar|lcd|retak|touch|sentuh/.test(query))
    return 'Layar retak atau sentuhan bermasalah dapat berkaitan dengan panel atau konektornya. Hindari menekan area retak dan cadangkan data jika perangkat masih bisa digunakan. Apakah gambar masih tampil normal?';
  if (/laptop|panas|lemot|lambat|kipas/.test(query))
    return 'Laptop yang panas atau melambat bisa dipengaruhi ventilasi, aplikasi yang berjalan, atau kondisi perangkat keras. Letakkan di permukaan rata, jangan menutup ventilasi, lalu simpan pekerjaan penting. Model dan gejala apa yang paling terasa?';
  if (/mati|nyala|hidup|boot/.test(query))
    return 'Perangkat yang tidak mau menyala dapat disebabkan daya, baterai, atau gangguan sistem. Jika tidak panas atau rusak secara fisik, coba isi daya dengan aksesori yang berfungsi selama beberapa menit. Apakah ada lampu, getaran, atau suara saat tombol daya ditekan?';
  return 'Saya bantu analisis keluhan awalnya. Ceritakan jenis perangkat, model jika tahu, dan gejala yang muncul—tanpa mengirim PIN, kata sandi, OTP, atau nomor IMEI. Setelah itu saya arahkan langkah aman berikutnya.';
}

export function registerAssistantRoutes(app) {
  app.get('/api/assistant/status', (_req, res) =>
    res.json({ mode: process.env.OPENAI_API_KEY?.trim() ? 'ai' : 'demo' })
  );
  app.post(
    '/api/assistant/chat',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Terlalu banyak pesan. Coba lagi dalam 15 menit.' },
    }),
    async (req, res) => {
      const { messages } = chatSchema.parse(req.body);
      const apiKey = process.env.OPENAI_API_KEY?.trim();
      if (!apiKey) return res.json({ reply: demoReply(messages.at(-1).content), mode: 'demo' });

      const model = process.env.OPENAI_MODEL?.trim() || 'gpt-6-luna';
      const { storeName } = await publicStore();
      let response;
      try {
        response = await fetch('https://api.openai.com/v1/responses', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            instructions: guidance(storeName || 'MejaServis'),
            input: messages.map((message) => ({ role: message.role, content: message.content })),
            max_output_tokens: 320,
            store: false,
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) {
          console.warn(`[assistant] Provider returned HTTP ${response.status}.`);
          return res
            .status(502)
            .json({ error: 'Asisten sedang sulit dihubungi. Coba lagi sebentar.' });
        }
        const payload = await response.json();
        const reply = (payload.output || [])
          .filter((item) => item.type === 'message')
          .flatMap((item) => item.content || [])
          .filter((item) => item.type === 'output_text')
          .map((item) => item.text)
          .join('\n')
          .trim();
        if (!reply)
          return res.status(502).json({
            error:
              'Asisten belum dapat menyusun jawaban. Coba lagi dengan kalimat yang lebih singkat.',
          });
        return res.json({ reply, mode: 'ai' });
      } catch (error) {
        console.warn(`[assistant] Provider request failed (${error.name || 'Error'}).`);
        return res
          .status(502)
          .json({ error: 'Asisten sedang sulit dihubungi. Coba lagi sebentar.' });
      }
    }
  );
}
