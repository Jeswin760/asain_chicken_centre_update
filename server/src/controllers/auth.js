const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {
  validationResult
} = require('express-validator');
const {
  User
} = require('../models');
const tokenFor = user => jwt.sign({
  id: user.id,
  role: user.role
}, process.env.JWT_SECRET, {
  expiresIn: process.env.JWT_EXPIRES_IN || '7d'
});
const safeUser = u => ({
  id: u.id,
  name: u.name,
  phone: u.phone,
  email: u.email,
  role: u.role,
  addresses: u.addresses
});
exports.register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({
      message: errors.array()[0].msg
    });
    const role = req.body.role || 'customer';
    if (role !== 'customer' && process.env.ALLOW_ADMIN_REGISTRATION !== 'true') return res.status(403).json({
      message: 'Privileged account creation is disabled'
    });
    const user = await User.create({
      name: req.body.name,
      phone: req.body.phone,
      email: req.body.email,
      password: await bcrypt.hash(req.body.password, 12),
      role
    });
    res.status(201).json({
      token: tokenFor(user),
      user: safeUser(user)
    });
  } catch (e) {
    next(e);
  }
};
exports.login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({
      message: errors.array()[0].msg
    });
    const user = await User.findOne({
      phone: req.body.phone
    }).select('+password');
    if (!user || !(await bcrypt.compare(req.body.password || '', user.password))) return res.status(401).json({
      message: 'Incorrect phone number or password'
    });
    if (!user.active) return res.status(403).json({
      message: 'Account disabled'
    });
    res.json({
      token: tokenFor(user),
      user: safeUser(user)
    });
  } catch (e) {
    next(e);
  }
};
exports.me = (req, res) => res.json({
  user: safeUser(req.user)
});
exports.updateMe = async (req, res, next) => {
  try {
    const {
      name,
      email,
      addresses,
      pushToken
    } = req.body;
    if (name) req.user.name = name;
    if (email !== undefined) req.user.email = email;
    if (addresses) req.user.addresses = addresses;
    if (pushToken && !req.user.pushTokens.includes(pushToken)) req.user.pushTokens.push(pushToken);
    await req.user.save();
    res.json({
      user: safeUser(req.user)
    });
  } catch (e) {
    next(e);
  }
};
