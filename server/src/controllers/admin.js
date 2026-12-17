const mongoose = require('mongoose');
const {
  Order,
  Product,
  User,
  Inventory
} = require('../models');
exports.dashboard = async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [orders, revenue, products, customers, lowStock, recent] = await Promise.all([Order.countDocuments({
      createdAt: {
        $gte: today
      }
    }), Order.aggregate([{
      $match: {
        createdAt: {
          $gte: today
        },
        $or: [{
          paymentStatus: 'paid'
        }, {
          paymentMethod: 'cod',
          status: 'delivered'
        }]
      }
    }, {
      $group: {
        _id: null,
        total: {
          $sum: '$total'
        }
      }
    }]), Product.countDocuments({
      active: true
    }), User.countDocuments({
      role: 'customer'
    }), Product.find({
      active: true,
      $expr: {
        $lte: ['$stock', '$lowStockAt']
      }
    }).select('name stock unit category'), Order.find().populate('customer', 'name').sort({
      createdAt: -1
    }).limit(7)]);
    const days = Array.from({
      length: 7
    }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      return d;
    });
    const series = await Order.aggregate([{
      $match: {
        createdAt: {
          $gte: days[0]
        }
      }
    }, {
      $group: {
        _id: {
          $dateToString: {
            format: '%Y-%m-%d',
            date: '$createdAt'
          }
        },
        orders: {
          $sum: 1
        },
        revenue: {
          $sum: '$total'
        }
      }
    }]);
    res.json({
      stats: {
        todayOrders: orders,
        todayRevenue: revenue[0]?.total || 0,
        products,
        customers,
        lowStockCount: lowStock.length
      },
      lowStock,
      recent,
      chart: days.map(d => {
        const key = d.toISOString().slice(0, 10);
        return {
          date: key,
          ...(series.find(x => x._id === key) || {
            orders: 0,
            revenue: 0
          })
        };
      })
    });
  } catch (e) {
    next(e);
  }
};
exports.customers = async (req, res, next) => {
  try {
    const q = req.query.search ? {
      $or: [{
        name: {
          $regex: req.query.search,
          $options: 'i'
        }
      }, {
        phone: {
          $regex: req.query.search,
          $options: 'i'
        }
      }],
      role: 'customer'
    } : {
      role: 'customer'
    };
    res.json({
      customers: await User.find(q).select('-password').sort({
        createdAt: -1
      }).limit(200)
    });
  } catch (e) {
    next(e);
  }
};
exports.inventory = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { product: productId, type, reason } = req.body;
    const quantity = Number(req.body.quantity);
    if (!productId || !['in', 'out', 'adjustment'].includes(type) || !Number.isFinite(quantity) || (type === 'adjustment' ? quantity < 0 : quantity <= 0)) return res.status(400).json({
      message: 'Provide a product, valid movement type, and a valid quantity'
    });
    let result;
    await session.withTransaction(async () => {
      const filter = { _id: productId };
      if (type === 'out') filter.stock = { $gte: quantity };
      const update = type === 'adjustment'
        ? { $set: { stock: quantity } }
        : { $inc: { stock: type === 'in' ? quantity : -quantity } };
      const p = await Product.findOneAndUpdate(filter, update, {
        new: true,
        runValidators: true,
        session
      });
      if (!p) {
        const exists = await Product.exists({ _id: productId }).session(session);
        const e = new Error(exists ? 'Cannot remove more stock than is currently available' : 'Product not found');
        e.status = exists ? 409 : 404;
        throw e;
      }
      const [entry] = await Inventory.create([{
        product: p._id,
        type,
        quantity,
        reason,
        by: req.user._id
      }], { session });
      result = { product: p, inventory: entry };
    });
    res.status(201).json(result);
  } catch (e) {
    next(e);
  } finally {
    await session.endSession();
  }
};
exports.inventoryHistory = async (req, res, next) => {
  try {
    res.json({
      inventory: await Inventory.find().populate('product', 'name unit category').populate('by', 'name').sort({
        createdAt: -1
      }).limit(100)
    });
  } catch (e) {
    next(e);
  }
};
exports.deliveryAgents = async (req, res, next) => {
  try {
    res.json({
      agents: await User.find({
        role: 'delivery',
        active: true
      }).select('name phone')
    });
  } catch (e) {
    next(e);
  }
};
