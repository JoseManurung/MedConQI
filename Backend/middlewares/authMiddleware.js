const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authorization token missing or malformed',
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_KEY || 'medconqi_secret_key');
    req.userId = decoded.id;
    req.userType = decoded.type;
    req.isDoctor = Boolean(decoded.isdoctor);

    if (req.body && typeof req.body === 'object' && !req.body.userId) {
      req.body.userId = decoded.id;
    }

    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token',
    });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.userType !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied: Admin privileges required',
    });
  }
  return next();
};

const requireDoctorOrAdmin = (req, res, next) => {
  if (!req.isDoctor && req.userType !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied: Doctor or Admin privileges required',
    });
  }
  return next();
};

module.exports = {
  authMiddleware,
  requireAdmin,
  requireDoctorOrAdmin,
};
