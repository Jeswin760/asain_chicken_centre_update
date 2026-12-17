const {
  Product
} = require('../models');
exports.list = async (req, res, next) => {
  try {
    const q = {
      active: true
    };
    if (req.query.category) q.category = req.query.category;
    if (req.query.search) q.name = {
      $regex: req.query.search,
      $options: 'i'
    };
    const products = await Product.find(q).sort({
      featured: -1,
      name: 1
    });
    res.json({
      products
    });
  } catch (e) {
    next(e);
  }
};
exports.detail = async (req, res, next) => {
  try {
    const p = await Product.findOne({
      _id: req.params.id,
      active: true
    });
    if (!p) return res.status(404).json({
      message: 'Product not found'
    });
    res.json({
      product: p
    });
  } catch (e) {
    next(e);
  }
};
exports.adminList = async (req, res, next) => {
  try {
    res.json({
      products: await Product.find().sort({
        createdAt: -1
      })
    });
  } catch (e) {
    next(e);
  }
};
exports.create = async (req, res, next) => {
  try {
    const d = {
      ...req.body,
      slug: (req.body.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now()
    };
    res.status(201).json({
      product: await Product.create(d)
    });
  } catch (e) {
    next(e);
  }
};
exports.update = async (req, res, next) => {
  try {
    const p = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!p) return res.status(404).json({
      message: 'Product not found'
    });
    res.json({
      product: p
    });
  } catch (e) {
    next(e);
  }
};
exports.remove = async (req, res, next) => {
  try {
    const p = await Product.findByIdAndUpdate(req.params.id, {
      active: false
    }, {
      new: true
    });
    if (!p) return res.status(404).json({
      message: 'Product not found'
    });
    res.json({
      message: 'Product archived'
    });
  } catch (e) {
    next(e);
  }
};
