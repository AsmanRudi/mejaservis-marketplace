// Memindahkan foto lama dari MongoDB ke R2. Aman dijalankan ulang; cadangkan database dahulu.
import 'dotenv/config';
import mongoose from 'mongoose';
import { Handover, Product, ServiceRequest } from './models.js';
import { r2Enabled, savePhoto } from './storage.js';

if (!r2Enabled()) throw new Error('Isi R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, dan R2_SECRET_ACCESS_KEY.');
await mongoose.connect(process.env.MONGO_URI);
let moved = 0;
for await (const row of ServiceRequest.find({ media: /^data:/ }).select('media').lean().cursor()) {
  const media = [];
  for (const photo of row.media)
    media.push(photo.startsWith('data:') ? (moved++, await savePhoto(photo, 'servis')) : photo);
  await ServiceRequest.updateOne({ _id: row._id }, { $set: { media } });
}
for await (const row of Product.find({ photo: /^data:/ }).select('photo').lean().cursor()) {
  await Product.updateOne({ _id: row._id }, { $set: { photo: await savePhoto(row.photo, 'produk') } });
  moved++;
}
for await (const row of Handover.find({ signature: /^data:/ }).select('signature').lean().cursor()) {
  await Handover.updateOne({ _id: row._id }, { $set: { signature: await savePhoto(row.signature, 'tanda-tangan') } });
  moved++;
}
console.log(`${moved} foto dipindahkan ke R2.`);
await mongoose.disconnect();
