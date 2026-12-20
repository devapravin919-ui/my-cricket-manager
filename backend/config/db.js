const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/my-cricket-manager';

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (global.__mcmMongoosePromise) {
    return global.__mcmMongoosePromise;
  }

  global.__mcmMongoosePromise = mongoose
    .connect(uri, { serverSelectionTimeoutMS: 10000 })
    .then((conn) => {
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    })
    .catch((error) => {
      global.__mcmMongoosePromise = null;
      console.error(`MongoDB connection error: ${error.message}`);
      if (process.env.VERCEL) {
        throw error;
      }
      process.exit(1);
    });

  return global.__mcmMongoosePromise;
};

module.exports = connectDB;
