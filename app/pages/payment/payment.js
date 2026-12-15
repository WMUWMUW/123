const { orders, merchants, STATUS, notify } = require('../../utils/store');

Page({
  data: {
    order: null,
    items: [],
    paying: false,
    error: '',
  },

  async onLoad(options) {
    this.orderId = Number(options.orderId);
    await this.loadOrder();
  },

  async loadOrder() {
    const res = await orders.list();
    if (res.error) {
      this.setData({ error: res.error.message || '订单加载失败' });
      return;
    }
    const order = (res.data || []).find((o) => o.id === this.orderId) || null;
    if (!order) {
      this.setData({ error: '订单不存在' });
      return;
    }
    let items = [];
    try { items = JSON.parse(order.items || '[]'); } catch (e) { items = []; }
    this.setData({
      order,
      items,
      total: (Number(order.total_amount) + 2).toFixed(2),
    });
  },

  async pay() {
    if (this.data.paying) return;
    this.setData({ paying: true, error: '' });

    const now = new Date().toISOString();
    const res = await orders.update(this.orderId, {
      status: STATUS.PAID,
      paid_at: now,
    });
    if (res.error || !res.data) {
      this.setData({ paying: false, error: (res.error && res.error.message) || '支付失败，请重试' });
      return;
    }

    // 通知商家有新订单
    const mRes = await merchants.list();
    const merchant = (mRes.data || []).find((m) => m.id === this.data.order.merchant_id);
    if (merchant && merchant.owner_id) {
      await notify(merchant.owner_id, this.orderId, 'new_order', '新订单待接单',
        '订单 ' + this.data.order.order_no + ' 已支付，请尽快接单备餐');
    }

    this.setData({ paying: false });
    wx.showToast({ title: '支付成功', icon: 'success' });
    setTimeout(() => {
      wx.redirectTo({ url: '/pages/order-detail/order-detail?id=' + this.orderId });
    }, 700);
  },
});
