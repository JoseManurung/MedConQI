const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');

dotenv.config();

const connectToDB = require('./config/connectToDB');
const userRoutes = require('./routes/userRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { startReminderScheduler } = require('./services/reminderService');

const app = express();

// Ensure uploads & public avatar directories exist
const uploadDir = path.resolve(__dirname, 'uploads');
const avatarDir = path.resolve(uploadDir, 'avatars');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}

// Global Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan('dev'));

// Serve only public profile avatars statically.
// Clinical lab PDFs and doctor credential PDFs remain strictly behind authenticated RBAC endpoints.
app.use('/uploads/avatars', express.static(avatarDir));

// Health Check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'MedConQI-Backend-Gateway',
    mlServiceUrl: process.env.ML_SERVICE_URL || 'http://127.0.0.1:8001',
  });
});

// Domain Routes
app.use('/api/user', userRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/admin', adminRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled API Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 8000;

const startServer = async () => {
  await connectToDB();
  startReminderScheduler();
  app.listen(PORT, () => {
    console.log(`MedConQI Backend Gateway running on http://127.0.0.1:${PORT}`);
  });
};

if (require.main === module) {
  startServer();
}

module.exports = app;
