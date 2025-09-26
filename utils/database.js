/**
 * Database connection utility
 * Handles MongoDB connection with Mongoose
 */

const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000, // Timeout after 5 seconds instead of 30
      maxPoolSize: 10, // Maintain up to 10 socket connections
      socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
      family: 4, // Use IPv4, skip trying IPv6
    });

    console.log(`📊 MongoDB Connected: ${conn.connection.host}`);

    // Handle connection events
    mongoose.connection.on('connected', () => {
      console.log('✅ Mongoose connected to MongoDB');
    });

    mongoose.connection.on('error', (err) => {
      console.error('❌ Mongoose connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ Mongoose disconnected from MongoDB');
    });

  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.log('⚠️ Server continuing without database - some features will be unavailable');
    console.log('💡 To fix this, please set up MongoDB:');
    console.log('   1. Install MongoDB locally, or');
    console.log('   2. Use MongoDB Atlas (cloud), or');
    console.log('   3. Run MongoDB in Docker');
    console.log('   See MONGODB_SETUP.md for detailed instructions');
    
    // Don't exit the process - let the server run without database
    // process.exit(1);
  }
};

// Check if database is connected
const isDBConnected = () => {
  return mongoose.connection.readyState === 1;
};

// Get database connection status
const getDBStatus = () => {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return {
    status: states[mongoose.connection.readyState] || 'unknown',
    host: mongoose.connection.host,
    port: mongoose.connection.port,
    name: mongoose.connection.name
  };
};

module.exports = { 
  connectDB, 
  isDBConnected, 
  getDBStatus 
};