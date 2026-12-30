const mongoose = require('mongoose');
const {
  Order,
  Product,
  Inventory,
  User
} = require('../models');
const {
  DELIVERY_COVERAGE_ENABLED,
  DELIVERY_RADIUS_KM,
  getDistanceFromStoreKm
} = require('../../../shared/deliveryCoverage');
exports.create = async (req, res, next) => {
  if (!/^\d{10}$/.test(req.body.address?.phone || '')) return res.status(400).json({
    message: 'Enter a valid 10-digit phone number'
  });
  if (DELIVERY_COVERAGE_ENABLED) {
    const distanceFromStore = getDistanceFromStoreKm(req.body.address?.location);
    if (distanceFromStore === null) return res.status(400).json({
      message: 'Use your current location to confirm delivery availability.'
    });
    if (distanceFromStore > DELIVERY_RADIUS_KM) return res.status(400).json({
      message: `Delivery is available only within ${DELIVERY_RADIUS_KM} km of our store. Your location is about ${distanceFromStore.toFixed(1)} km away.`
    });
  }
  const session = await mongoose.startSession();
  try {
    let created;
    await session.withTransaction(async () => {
      const lines = req.body.items;
      if (!Array.isArray(lines) || !lines.length || lines.length > 40) {
        const e = new Error('Add at least one item');
        e.status = 400;
        throw e;
      }
      const items = [];
      let subtotal = 0;
      for (const line of lines) {
        const p = await Product.findOne({
          _id: line.product,
          active: true
        }).session(session);
        const q = Number(line.quantity);
        if (!p || !Number.isFinite(q) || q <= 0 || q > 100) {
          const e = new Error('Invalid product or quantity');
          e.status = 400;
          throw e;
        }
        if (p.category === 'Eggs' && (q < 10 || !Number.isInteger(q))) {
          const e = new Error('Minimum order for eggs is 10 eggs');
          e.status = 400;
          throw e;
        }
        if (p.stock < q) {
          const e = new Error(`${p.name} is low on stock`);
          e.status = 409;
          throw e;
        }
        const lineTotal = Math.round(p.price * q * 100) / 100;
        subtotal += lineTotal;
        items.push({
          product: p._id,
          name: p.name,
          quantity: q,
          unit: p.unit,
          price: p.price,
          lineTotal
        });
        p.stock -= q;
        await p.save({
          session
        });
        await Inventory.create([{
          product: p._id,
          type: 'out',
          quantity: q,
          reason: 'Order reservation'
        }], {
          session
        });
      }
      const fee = subtotal >= 499 ? 0 : 40;
      const [order] = await Order.create([{
        orderNumber: 'ACC' + Date.now().toString().slice(-8),
        customer: req.user._id,
        items,
        subtotal,
        deliveryFee: fee,
        total: subtotal + fee,
        address: req.body.address,
        paymentMethod: req.body.paymentMethod === 'online' ? 'online' : 'cod',
        paymentStatus: 'pending',
        notes: req.body.notes,
        statusHistory: [{
          status: 'placed',
          by: req.user._id
        }]
      }], {
        session
      });
      created = order;
    });
    res.status(201).json({
      order: created
    });
  } catch (e) {
    next(e);
  } finally {
    await session.endSession();
  }
};
exports.mine = async (req, res, next) => {
  try {
    res.json({
      orders: await Order.find({
        customer: req.user._id
      }).sort({
        createdAt: -1
      })
    });
  } catch (e) {
    next(e);
  }
};
exports.get = async (req, res, next) => {
  try {
    const q = req.user.role === 'customer' ? {
      _id: req.params.id,
      customer: req.user._id
    } : {
      _id: req.params.id
    };
    const order = await Order.findOne(q).populate('customer', 'name phone').populate('deliveryAgent', 'name phone');
    if (!order) return res.status(404).json({
      message: 'Order not found'
    });
    res.json({
      order
    });
  } catch (e) {
    next(e);
  }
};
exports.cancelMine = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let order;
    await session.withTransaction(async () => {
      order = await Order.findOne({
        _id: req.params.id,
        customer: req.user._id
      }).session(session);
      if (!order) {
        const e = new Error('Order not found');
        e.status = 404;
        throw e;
      }
      if (order.status !== 'placed' || order.paymentStatus === 'paid') {
        const e = new Error('This order can no longer be cancelled here');
        e.status = 409;
        throw e;
      }
      for (const item of order.items) {
        await Product.updateOne({
          _id: item.product
        }, {
          $inc: {
            stock: item.quantity
          }
        }, {
          session
        });
        await Inventory.create([{
          product: item.product,
          type: 'in',
          quantity: item.quantity,
          reason: `Restocked from cancelled order ${order.orderNumber}`,
          by: req.user._id
        }], {
          session
        });
      }
      order.status = 'cancelled';
      order.statusHistory.push({
        status: 'cancelled',
        note: 'Cancelled by customer',
        by: req.user._id
      });
      await order.save({
        session
      });
    });
    res.json({
      order
    });
  } catch (e) {
    next(e);
  } finally {
    await session.endSession();
  }
};
exports.adminList = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    res.json({
      orders: await Order.find(filter).populate('customer', 'name phone').populate('deliveryAgent', 'name phone').sort({
        createdAt: -1
      }).limit(200)
    });
  } catch (e) {
    next(e);
  }
};
exports.changeStatus = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const allowed = ['confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'];
    if (!allowed.includes(req.body.status)) return res.status(400).json({
      message: 'Invalid status'
    });
    let result;
    await session.withTransaction(async () => {
      const order = await Order.findById(req.params.id).session(session);
      if (!order) {
        const e = new Error('Order not found');
        e.status = 404;
        throw e;
      }
      if (req.user.role === 'delivery' && (!order.deliveryAgent || String(order.deliveryAgent) !== String(req.user._id) || !['out_for_delivery', 'delivered'].includes(req.body.status))) {
        const e = new Error('This order is not assigned to you');
        e.status = 403;
        throw e;
      }
      if (['delivered', 'cancelled'].includes(order.status)) {
        const e = new Error('This order is already closed');
        e.status = 409;
        throw e;
      }
      if (req.body.status === 'delivered' && order.paymentMethod === 'online' && order.paymentStatus !== 'paid') {
        const e = new Error('Payment must be collected before delivery');
        e.status = 409;
        throw e;
      }
      if (req.body.status === 'cancelled' && order.paymentStatus === 'paid') {
        const e = new Error('Paid orders must be refunded before they can be cancelled');
        e.status = 409;
        throw e;
      }
      if (req.body.status === 'cancelled') {
        for (const item of order.items) {
          await Product.updateOne({
            _id: item.product
          }, {
            $inc: {
              stock: item.quantity
            }
          }, {
            session
          });
          await Inventory.create([{
            product: item.product,
            type: 'in',
            quantity: item.quantity,
            reason: `Restocked from cancelled order ${order.orderNumber}`,
            by: req.user._id
          }], {
            session
          });
        }
      }
      order.status = req.body.status;
      order.statusHistory.push({
        status: req.body.status,
        note: req.body.note,
        by: req.user._id
      });
      await order.save({
        session
      });
      result = order;
    });
    res.json({
      order: result
    });
    const customer = await require('../models').User.findById(result.customer).select('pushTokens');
    const {
      sendPush
    } = require('../services/notifications');
    const cancelled = result.status === 'cancelled';
    const statusLabel = result.status.replaceAll('_', ' ');
    await sendPush(customer?.pushTokens, cancelled ? 'Your order was cancelled' : 'Your order status changed', cancelled ? `Order ${result.orderNumber} was cancelled by the store.` : `Order ${result.orderNumber} is now ${statusLabel}.`, {
      orderId: result.id,
      status: result.status
    });
  } catch (e) {
    next(e);
  } finally {
    await session.endSession();
  }
};
exports.assign = async (req, res, next) => {
  try {
    const agent = await User.findOne({
      _id: req.body.deliveryAgent,
      role: 'delivery',
      active: true
    });
    if (!agent) return res.status(400).json({
      message: 'Choose an active delivery agent'
    });
    const order = await Order.findByIdAndUpdate(req.params.id, {
      deliveryAgent: agent._id
    }, {
      new: true
    }).populate('deliveryAgent', 'name phone');
    if (!order) return res.status(404).json({
      message: 'Order not found'
    });
    res.json({
      order
    });
  } catch (e) {
    next(e);
  }
};
exports.deliveryQueue = async (req, res, next) => {
  try {
    res.json({
      orders: await Order.find({
        deliveryAgent: req.user._id,
        status: {
          $in: ['ready', 'out_for_delivery']
        }
      }).populate('customer', 'name phone').sort({
        createdAt: 1
      })
    });
  } catch (e) {
    next(e);
  }
};
