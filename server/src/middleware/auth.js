const jwt = require('jsonwebtoken');
const {
  User
} = require('../models');
exports.protect = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.startsWith('Bearer ') && req.headers.authorization.slice(7);
    if (!token) return res.status(401).json({
      message: 'Sign in to continue'
    });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id);
    if (!user || !user.active) return res.status(401).json({
      message: 'Account unavailable'
    });
    req.user = user;
    next();
  } catch (e) {
    res.status(401).json({
      message: 'Session expired or invalid'
    });
  }
};
exports.allow = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({
  message: 'You do not have permission to do that'
});
