import 'dotenv/config';
import mongoose from 'mongoose';
import { seedBase } from './domain.js';
if (!process.env.MONGO_URI) throw new Error('MONGO_URI belum diatur.');
await mongoose.connect(process.env.MONGO_URI);
await seedBase();
console.log('Demo users, service categories, and sample products are ready.');
await mongoose.disconnect();
