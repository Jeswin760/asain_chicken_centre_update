const crypto = require('crypto');
const Razorpay = require('razorpay');
const {
  Order
} = require('../models');
exports.create = async (req, res, next) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      customer: req.user._id
    });
    if (!order) return res.status(404).json({
      message: 'Order not found'
    });
    if (order.paymentMethod !== 'online') return res.status(400).json({
      message: 'This order is cash on delivery'
    });
    if (order.paymentStatus === 'paid') return res.status(409).json({
      message: 'Order is already paid'
    });
    if (process.env.PAYMENT_PROVIDER === 'razorpay') {
      if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({
        message: 'Online payment is not configured'
      });
      const rzp = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
      });
      const payment = await rzp.orders.create({
        amount: Math.round(order.total * 100),
        currency: 'INR',
        receipt: order.orderNumber
      });
      order.gatewayOrderId = payment.id;
      await order.save();
      return res.json({
        provider: 'razorpay',
        keyId: process.env.RAZORPAY_KEY_ID,
        paymentOrder: payment,
        order
      });
    }
    res.json({
      provider: 'mock',
      paymentOrder: {
        id: 'mock_' + order.id,
        amount: Math.round(order.total * 100),
        currency: 'INR'
      },
      order
    });
  } catch (e) {
    next(e);
  }
};
exports.verify = async (req, res, next) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;
    const order = await Order.findOne({
      _id: req.params.id,
      customer: req.user._id
    });
    if (!order) return res.status(404).json({
      message: 'Order not found'
    });
    if (process.env.PAYMENT_PROVIDER === 'razorpay') {
      if (razorpay_order_id !== order.gatewayOrderId) return res.status(400).json({
        message: 'Payment order does not match'
      });
      const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
      if (!razorpay_signature || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpay_signature))) return res.status(400).json({
        message: 'Payment verification failed'
      });
    } else if (req.body.mockSuccess !== true) return res.status(400).json({
      message: 'Payment was not completed'
    });
    order.paymentStatus = 'paid';
    order.paymentId = razorpay_payment_id || razorpay_order_id || 'mock_' + Date.now();
    await order.save();
    res.json({
      message: 'Payment confirmed',
      order
    });
  } catch (e) {
    next(e);
  }
};
exports.webhook = async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !signature) return res.status(400).send('Webhook not configured');
    const expected = crypto.createHmac('sha256', secret).update(req.body).digest('hex');
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return res.status(400).send('Invalid signature');
    const event = JSON.parse(req.body.toString());
    if (event.event === 'payment.captured') {
      const payment = event.payload.payment.entity;
      await Order.findOneAndUpdate({
        gatewayOrderId: payment.order_id
      }, {
        paymentStatus: 'paid',
        paymentId: payment.id
      });
    }
    res.json({
      received: true
    });
  } catch (e) {
    console.error(e);
    res.status(400).send('Invalid webhook');
  }
};
