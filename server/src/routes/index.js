const router = require('express').Router();
const {
  body
} = require('express-validator');
const {
  protect,
  allow
} = require('../middleware/auth');
const auth = require('../controllers/auth');
const catalog = require('../controllers/catalog');
const orders = require('../controllers/orders');
const payments = require('../controllers/payments');
const admin = require('../controllers/admin');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');
const uploadDir = path.resolve(process.env.UPLOAD_DIR || 'uploads');
fs.mkdirSync(uploadDir, {
  recursive: true
});
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${require('crypto').randomBytes(6).toString('hex')}${path.extname(file.originalname).toLowerCase()}`)
  }),
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.mimetype))
});
const staff = allow('admin', 'staff');
const otpSendLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    message: 'Too many verification code requests. Please wait 15 minutes before trying again.'
  })
});
router.post('/auth/register', [body('name').trim().isLength({
  min: 2,
  max: 80
}).withMessage('Name must be between 2 and 80 characters'), body('phone').matches(/^\d{10}$/).withMessage('Enter a valid 10-digit phone number'), body('password').isLength({
  min: 8
}).withMessage('Password must be at least 8 characters')], auth.register);
router.post('/auth/register/start', otpSendLimit, [body('name').trim().isLength({
  min: 2,
  max: 80
}).withMessage('Name must be between 2 and 80 characters'), body('phone').matches(/^\d{10}$/).withMessage('Enter a valid 10-digit phone number'), body('password').isLength({
  min: 8
}).withMessage('Password must be at least 8 characters')], auth.registerStart);
router.post('/auth/register/verify', [body('name').trim().isLength({
  min: 2,
  max: 80
}).withMessage('Name must be between 2 and 80 characters'), body('phone').matches(/^\d{10}$/).withMessage('Enter a valid 10-digit phone number'), body('password').isLength({
  min: 8
}).withMessage('Password must be at least 8 characters'), body('code').matches(/^\d{4,10}$/).withMessage('Enter the verification code')], auth.registerVerify);
router.post('/auth/login', [body('phone').matches(/^\d{10}$/).withMessage('Enter a valid 10-digit phone number'), body('password').notEmpty()], auth.login);
router.get('/auth/me', protect, auth.me);
router.patch('/auth/me', protect, auth.updateMe);
router.get('/products', catalog.list);
router.get('/products/:id', catalog.detail);
router.post('/admin/uploads', protect, allow('admin', 'staff'), upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({
    message: 'Choose a JPG, PNG, WebP or AVIF image up to 5 MB'
  });
  res.status(201).json({
    url: `/uploads/${req.file.filename}`
  });
});
router.post('/orders', protect, allow('customer'), orders.create);
router.get('/orders/mine', protect, allow('customer'), orders.mine);
router.get('/orders/:id', protect, orders.get);
router.delete('/orders/:id', protect, allow('customer'), orders.cancelMine);
router.post('/payments/:id/order', protect, allow('customer'), payments.create);
router.post('/payments/:id/verify', protect, allow('customer'), payments.verify);
router.get('/delivery/orders', protect, allow('delivery'), orders.deliveryQueue);
router.patch('/delivery/orders/:id/status', protect, allow('delivery'), orders.changeStatus);
router.get('/admin/dashboard', protect, staff, admin.dashboard);
router.get('/admin/products', protect, staff, catalog.adminList);
router.post('/admin/products', protect, staff, catalog.create);
router.patch('/admin/products/:id', protect, staff, catalog.update);
router.delete('/admin/products/:id', protect, staff, catalog.remove);
router.get('/admin/orders', protect, staff, orders.adminList);
router.patch('/admin/orders/:id/status', protect, staff, orders.changeStatus);
router.patch('/admin/orders/:id/assign', protect, staff, orders.assign);
router.get('/admin/customers', protect, staff, admin.customers);
router.get('/admin/delivery-agents', protect, staff, admin.deliveryAgents);
router.post('/admin/inventory', protect, staff, admin.inventory);
router.get('/admin/inventory', protect, staff, admin.inventoryHistory);
module.exports = router;
