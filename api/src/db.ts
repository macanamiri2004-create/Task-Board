import mongoose from 'mongoose';

// why: strictQuery drops unknown filter keys; sanitizeFilter turns {$ne: ..} objects in user-supplied
// filter values into literal $eq matches, which blocks NoSQL operator injection
mongoose.set('strictQuery', true);
mongoose.set('sanitizeFilter', true);

export async function connectDb(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}
