const session = require('../../utils/session');
const { orders, riders, STATUS, STATUS_TEXT, notify } = require('../../utils/store');

Page({
  data: {
    authState: 'checking',
    activeTab: 'available',
    availableOrders: [],
    myOrders: [],
    loading: false,
    error: '',
    grabbingId: null,
    riderId: '',
    riderName: '',
  },

  async onShow() {
    await this.restore();
  },

  async restore() {
    this.setData({ authState: 'checking' });
    const { data: sData, error } = await getApp().ensureSession();
    if (error || !sData) {
      getApp().resetSession();
      this.setData({ authState: 'signed-out' });
      return;
    }
    const info = await session.detectRoles();
    if (!info.myRider) {
      this.setData({ authState: 'no-rider' });
      return;
    }
    this.setData({
      authState: 'signed-in',
      riderId: info.myRider.owner_id,
      riderName: info.myRider.name,
    });
    await this.loadOrders();
  },

  async onSignedIn() {
    getApp().resetSession();
    await this.restore();
  },

  onTabTap(e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab });
  },

  async loadOrders() {
    this.setData({ loading: true, error: '' });
    const res = await orders.list();
    if (res.error) {
      this.setData({ loading: false, error: res.error.message || '订单加载失败' });
      return;
    }
    const { riderId } = this.data;
    const list = (res.data || []).map((o) => {
      let items = [];
      try { items = JSON.parse(o.items || '[]'); } catch (e) { items = []; }
      return {
        ...o,
        statusText: STATUS_TEXT[o.status] || o.status,
        itemSummary: items.map((i) => i.name + '×' + i.qty).join('、'),
        totalWithFee: Number(o.total_amount) + 2,
      };
    });
    const available = list.filter((o) => o.status === 'ready' && !o.rider_id);
    const mine = list.filter((o) => o.rider_id === riderId && o.status === 'delivering');
    this.setData({ loading: false, availableOrders: available, myOrders: mine });
  },

  async grab(e) {
    const id = e.currentTarget.dataset.id;
    if (this.data.grabbingId) return;
    const order = this.data.availableOrders.find((o) => o.id === id);
    if (!order) return;
    this.setData({ grabbingId: id, error: '' });

    const patch = {
      status: STATUS.DELIVERING,
      rider_id: this.data.riderId,
      rider_name: this.data.riderName,
      picked_at: new Date().toISOString(),
    };
    const res = await orders.update(id, patch);
    if (res.error || !res.data) {
      this.setData({ grabbingId: null, error: (res.error && res.error.message) || '抢单失败，可能已被其他骑手接走' });
      await this.loadOrders();
      return;
    }

    // 通知顾客和商家：骑手已接单派送
    await notify(order.owner_id, id, 'rider_assigned', '骑手已接单派送',
      '你的订单 ' + order.order_no + ' 骑手 ' + this.data.riderName + ' 已取餐，正在派送');

    const { merchants } = require('../../utils/store');
    const mRes = await merchants.list();
    const merchant = (mRes.data || []).find((m) => m.id === order.merchant_id);
    if (merchant && merchant.owner_id) {
      await notify(merchant.owner_id, id, 'rider_assigned', '骑手已取餐',
        '订单 ' + order.order_no + ' 骑手 ' + this.data.riderName + ' 已取餐配送');
    }

    this.setData({ grabbingId: null, activeTab: 'mine' });
    wx.showToast({ title: '抢单成功', icon: 'success' });
    await this.loadOrders();
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + e.currentTarget.dataset.id });
  },

  goApply() {
    wx.navigateTo({ url: '/pages/rider-apply/rider-apply' });
  },
});
