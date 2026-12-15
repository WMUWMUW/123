const { orders, riders, merchants, STATUS, STATUS_TEXT, notify } = require('../../utils/store');
const session = require('../../utils/session');

const STEP_MAP = {
  unpaid: 0,
  paid: 1,
  accepted: 2,
  ready: 3,
  delivering: 4,
  delivered: 5,
};

Page({
  data: {
    order: null,
    items: [],
    statusText: '',
    step: 0,
    steps: [
      { label: '提交订单', key: 'created_at' },
      { label: '商家接单', key: 'accepted_at' },
      { label: '备餐完成', key: 'ready_at' },
      { label: '骑手配送', key: 'picked_at' },
      { label: '已送达', key: 'delivered_at' },
    ],
    role: 'customer',
    isMine: false,
    isMerchant: false,
    isRider: false,
    riderInfo: null,
    actionLoading: false,
    error: '',
  },

  async onLoad(options) {
    this.orderId = Number(options.id);
    this.setData({ role: session.getActiveRole() });
    await this.load();
  },

  async onShow() {
    if (this.orderId) await this.load();
  },

  async load() {
    const res = await orders.list();
    if (res.error) {
      this.setData({ error: res.error.message || '加载失败' });
      return;
    }
    const order = (res.data || []).find((o) => o.id === this.orderId) || null;
    if (!order) {
      this.setData({ error: '订单不存在' });
      return;
    }
    let items = [];
    try { items = JSON.parse(order.items || '[]'); } catch (e) { items = []; }

    const { data: sData } = await getApp().ensureSession();
    const uid = sData ? sData.user.id : '';

    let riderInfo = null;
    const rRes = await riders.list();
    const riderList = rRes.data || [];
    if (order.rider_id) {
      riderInfo = riderList.find((r) => r.owner_id === order.rider_id) || null;
    }
    const myRider = riderList.find((r) => r.owner_id === uid) || null;

    let myMerchant = null;
    const mRes = await merchants.list();
    myMerchant = (mRes.data || []).find((m) => m.id === order.merchant_id) || null;

    const steps = this.data.steps.map((s) => ({
      ...s,
      time: this.formatTime(order[s.key]),
    }));

    this.setData({
      order,
      items,
      steps,
      statusText: STATUS_TEXT[order.status] || order.status,
      step: STEP_MAP[order.status] || 0,
      riderInfo,
      isMine: order.owner_id === uid,
      isMerchant: !!(myMerchant && myMerchant.owner_id === uid),
      isRider: !!myRider,
    });
  },

  formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  },

  async changeStatus(nextStatus, timeField, notifyConfig) {
    if (this.data.actionLoading) return;
    this.setData({ actionLoading: true, error: '' });
    const patch = { status: nextStatus };
    if (timeField) patch[timeField] = new Date().toISOString();
    const res = await orders.update(this.orderId, patch);
    if (res.error || !res.data) {
      this.setData({ actionLoading: false, error: (res.error && res.error.message) || '操作失败' });
      return;
    }
    if (notifyConfig) {
      const { data: sData } = await getApp().ensureSession();
      const uid = sData ? sData.user.id : '';
      await notify(notifyConfig.target(uid, this.data.order), this.orderId, notifyConfig.type, notifyConfig.title, notifyConfig.content);
    }
    this.setData({ actionLoading: false });
    wx.showToast({ title: '操作成功', icon: 'success' });
    await this.load();
  },

  goPay() {
    wx.navigateTo({ url: '/pages/payment/payment?orderId=' + this.orderId });
  },

  async cancelOrder() {
    const res = await wx.showModal({ title: '取消订单', content: '确定要取消该订单吗？', confirmColor: '#ff6a3d' });
    if (!res.confirm) return;
    await this.changeStatus(STATUS.CANCELLED, null, null);
  },

  // 商家：接单
  acceptOrder() {
    this.changeStatus(STATUS.ACCEPTED, 'accepted_at', {
      target: (uid, o) => o.owner_id,
      type: 'order_accepted',
      title: '商家已接单',
      content: '订单 ' + (this.data.order.order_no || '') + ' 商家已接单，正在为你备餐',
    });
  },

  // 商家：备好待取
  readyOrder() {
    this.changeStatus(STATUS.READY, 'ready_at', {
      target: (uid, o) => o.owner_id,
      type: 'order_ready',
      title: '餐品已备好',
      content: '订单 ' + (this.data.order.order_no || '') + ' 已备好，骑手即将取餐',
    });
  },

  // 骑手：确认取餐并开始配送（抢单）
  async pickupOrder() {
    if (this.data.actionLoading) return;
    this.setData({ actionLoading: true, error: '' });
    const { data: sData } = await getApp().ensureSession();
    const uid = sData ? sData.user.id : '';
    const rRes = await riders.list();
    const myRider = (rRes.data || []).find((r) => r.owner_id === uid);
    const patch = {
      status: STATUS.DELIVERING,
      picked_at: new Date().toISOString(),
      rider_id: uid,
      rider_name: myRider ? myRider.name : '骑手',
    };
    const res = await orders.update(this.orderId, patch);
    if (res.error || !res.data) {
      this.setData({ actionLoading: false, error: (res.error && res.error.message) || '抢单失败' });
      return;
    }
    await notify(this.data.order.owner_id, this.orderId, 'rider_assigned', '骑手已接单派送',
      '你的订单 ' + (this.data.order.order_no || '') + ' 骑手 ' + patch.rider_name + ' 已取餐，正在派送');
    this.setData({ actionLoading: false });
    wx.showToast({ title: '抢单成功', icon: 'success' });
    await this.load();
  },

  // 骑手：确认送达
  deliverOrder() {
    this.changeStatus(STATUS.DELIVERED, 'delivered_at', {
      target: (uid, o) => o.owner_id,
      type: 'order_delivered',
      title: '订单已送达',
      content: '你的订单 ' + (this.data.order.order_no || '') + ' 已送达取餐点，请及时领取',
    });
  },
});
