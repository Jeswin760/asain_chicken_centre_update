const mongoose = require('mongoose');
const {
  Schema,
  model
} = mongoose;
const userSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  phone: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  email: {
    type: String,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    select: false
  },
  role: {
    type: String,
    enum: ['customer', 'admin', 'staff', 'delivery'],
    default: 'customer'
  },
  addresses: [{
    label: String,
    line1: String,
    line2: String,
    landmark: String,
    city: {
      type: String,
      default: 'Hosur'
    },
    pincode: String,
    location: {
      lat: Number,
      lng: Number
    },
    isDefault: Boolean
  }],
  pushTokens: [String],
  active: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});
const productSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  slug: {
    type: String,
    unique: true
  },
  description: String,
  category: {
    type: String,
    enum: ['Fresh Chicken', 'Cuts & Curry', 'Masala Packet', 'Offal', 'Eggs'],
    default: 'Fresh Chicken'
  },
  image: String,
  price: {
    type: Number,
    required: true,
    min: 0
  },
  unit: {
    type: String,
    enum: ['kg', 'piece', 'pack', 'dozen', 'egg', '10 eggs'],
    default: 'kg'
  },
  stock: {
    type: Number,
    default: 0,
    min: 0
  },
  lowStockAt: {
    type: Number,
    default: 5
  },
  active: {
    type: Boolean,
    default: true
  },
  featured: Boolean
}, {
  timestamps: true
});
const orderSchema = new Schema({
  orderNumber: {
    type: String,
    unique: true
  },
  customer: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  items: [{
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product'
    },
    name: String,
    quantity: Number,
    unit: String,
    price: Number,
    lineTotal: Number
  }],
  subtotal: Number,
  deliveryFee: Number,
  discount: {
    type: Number,
    default: 0
  },
  total: Number,
  address: Schema.Types.Mixed,
  paymentMethod: {
    type: String,
    enum: ['online', 'cod'],
    default: 'cod'
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending'
  },
  paymentId: String,
  gatewayOrderId: {
    type: String,
    index: true
  },
  status: {
    type: String,
    enum: ['placed', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'],
    default: 'placed'
  },
  notes: String,
  deliveryAgent: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  statusHistory: [{
    status: String,
    note: String,
    at: {
      type: Date,
      default: Date.now
    },
    by: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    }
  }]
}, {
  timestamps: true
});
orderSchema.index({
  customer: 1,
  createdAt: -1
});
const inventorySchema = new Schema({
  product: {
    type: Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  type: {
    type: String,
    enum: ['in', 'out', 'adjustment'],
    required: true
  },
  quantity: {
    type: Number,
    required: true
  },
  reason: String,
  by: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});
module.exports = {
  User: model('User', userSchema),
  Product: model('Product', productSchema),
  Order: model('Order', orderSchema),
  Inventory: model('Inventory', inventorySchema)
};
