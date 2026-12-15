// 业务数据层：基于官方 createTableAccess 封装各表访问，页面不直接写 cloud.database。
const { cloud } = require('./cloud');
const { createTableAccess } = require('./workbuddy-data-access');

// 各表字段白名单。owner_id 由服务端 auth.uid() 填充，客户端不提交。
const merchants = createTableAccess(cloud, {
  table: 'merchants',
  columns: ['id', 'owner_id', 'owner_name', 'name', 'category', 'description', 'logo_url', 'phone', 'status', 'created_at'],
  orderBy: { column: 'id', ascending: false },
  toRow(p) {
    return {
      ...(p.name !== undefined ? { name: p.name } : {}),
      ...(p.owner_name !== undefined ? { owner_name: p.owner_name } : {}),
      ...(p.category !== undefined ? { category: p.category } : {}),
      ...(p.description !== undefined ? { description: p.description } : {}),
      ...(p.logo_url !== undefined ? { logo_url: p.logo_url } : {}),
      ...(p.phone !== undefined ? { phone: p.phone } : {}),
      ...(p.status !== undefined ? { status: p.status } : {}),
    };
  },
});

const dishes = createTableAccess(cloud, {
  table: 'dishes',
  columns: ['id', 'owner_id', 'merchant_id', 'name', 'category', 'price', 'description', 'image_url', 'stock', 'status', 'created_at'],
  orderBy: { column: 'id', ascending: false },
  toRow(p) {
    return {
      ...(p.merchant_id !== undefined ? { merchant_id: p.merchant_id } : {}),
      ...(p.name !== undefined ? { name: p.name } : {}),
      ...(p.category !== undefined ? { category: p.category } : {}),
      ...(p.price !== undefined ? { price: p.price } : {}),
      ...(p.description !== undefined ? { description: p.description } : {}),
      ...(p.image_url !== undefined ? { image_url: p.image_url } : {}),
      ...(p.stock !== undefined ? { stock: p.stock } : {}),
      ...(p.status !== undefined ? { status: p.status } : {}),
    };
  },
});

const deliveryPoints = createTableAccess(cloud, {
  table: 'delivery_points',
  columns: ['id', 'name', 'location', 'sort_order', 'status', 'created_at'],
  orderBy: { column: 'sort_order', ascending: true },
  toRow(p) {
    return {
      ...(p.name !== undefined ? { name: p.name } : {}),
      ...(p.location !== undefined ? { location: p.location } : {}),
      ...(p.sort_order !== undefined ? { sort_order: p.sort_order } : {}),
      ...(p.status !== undefined ? { status: p.status } : {}),
    };
  },
});

const riders = createTableAccess(cloud, {
  table: 'riders',
  columns: ['id', 'owner_id', 'owner_name', 'name', 'phone', 'status', 'created_at'],
  orderBy: { column: 'id', ascending: false },
  toRow(p) {
    return {
      ...(p.name !== undefined ? { name: p.name } : {}),
      ...(p.owner_name !== undefined ? { owner_name: p.owner_name } : {}),
      ...(p.phone !== undefined ? { phone: p.phone } : {}),
      ...(p.status !== undefined ? { status: p.status } : {}),
    };
  },
});

const orders = createTableAccess(cloud, {
  table: 'orders',
  columns: ['id', 'owner_id', 'order_no', 'merchant_id', 'merchant_name', 'items', 'total_amount', 'schedule_type', 'reserve_time', 'delivery_point', 'delivery_note', 'contact_name', 'contact_phone', 'status', 'rider_id', 'rider_name', 'paid_at', 'accepted_at', 'ready_at', 'picked_at', 'delivered_at', 'created_at'],
  orderBy: { column: 'id', ascending: false },
  toRow(p) {
    const fields = ['order_no', 'merchant_id', 'merchant_name', 'items', 'total_amount', 'schedule_type', 'reserve_time', 'delivery_point', 'delivery_note', 'contact_name', 'contact_phone', 'status', 'rider_id', 'rider_name', 'paid_at', 'accepted_at', 'ready_at', 'picked_at', 'delivered_at'];
    const row = {};
    fields.forEach((k) => { if (p[k] !== undefined) row[k] = p[k]; });
    return row;
  },
});

const notifications = createTableAccess(cloud, {
  table: 'notifications',
  columns: ['id', 'owner_id', 'order_id', 'type', 'title', 'content', 'is_read', 'created_at'],
  orderBy: { column: 'id', ascending: false },
  toRow(p) {
    const fields = ['owner_id', 'order_id', 'type', 'title', 'content', 'is_read'];
    const row = {};
    fields.forEach((k) => { if (p[k] !== undefined) row[k] = p[k]; });
    return row;
  },
});

// 订单状态常量
const STATUS = {
  UNPAID: 'unpaid',
  PAID: 'paid',
  ACCEPTED: 'accepted',
  READY: 'ready',
  DELIVERING: 'delivering',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
};

const STATUS_TEXT = {
  unpaid: '待支付',
  paid: '待商家接单',
  accepted: '商家制作中',
  ready: '待骑手取餐',
  delivering: '配送中',
  delivered: '已送达',
  cancelled: '已取消',
};

function makeOrderNo() {
  const d = new Date();
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const stamp = '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return 'WM' + stamp + rand;
}

// 给订单相关方推送站内通知（尽力而为，不影响主流程）
async function notify(ownerId, orderId, type, title, content) {
  if (!ownerId) return { data: null, error: null };
  return notifications.create({ owner_id: ownerId, order_id: orderId, type, title, content, is_read: false });
}

module.exports = {
  cloud,
  merchants,
  dishes,
  deliveryPoints,
  riders,
  orders,
  notifications,
  STATUS,
  STATUS_TEXT,
  makeOrderNo,
  notify,
};
