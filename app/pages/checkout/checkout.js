const { deliveryPoints, STATUS, makeOrderNo, notify } = require('../../utils/store');
const session = require('../../utils/session');

const DELIVERY_FEE = 2;

Page({
  data: {
    draft: null,
    points: [],
    pointIndex: -1,
    scheduleTypes: [{ key: 'now', label: '立即配送' }, { key: 'reserve', label: '预定配送' }],
    scheduleIndex: 0,
    reserveDate: '',
    reserveTime: '',
    timeSlots: ['11:00-11:30', '11:30-12:00', '12:00-12:30', '12:30-13:00', '17:00-17:30', '17:30-18:00', '18:00-18:30'],
    slotIndex: 0,
    contactName: '',
    contactPhone: '',
    note: '',
    submitting: false,
    error: '',
  },

  async onLoad() {
    const draft = wx.getStorageSync('campus_checkout_draft');
    if (!draft || !draft.items || draft.items.length === 0) {
      wx.showToast({ title: '购物车为空', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 800);
      return;
    }
    const profile = session.getProfile();
    this.setData({
      draft,
      contactName: profile.name || '',
    });
    await this.loadPoints();
    this.pickToday();
  },

  async loadPoints() {
    const res = await deliveryPoints.list();
    if (!res.error) {
      this.setData({ points: res.data || [] });
    }
  },

  pickToday() {
    const d = new Date();
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    this.setData({
      reserveDate: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
    });
  },

  onPointChange(e) {
    this.setData({ pointIndex: Number(e.detail.value) });
  },

  onScheduleTap(e) {
    this.setData({ scheduleIndex: Number(e.currentTarget.dataset.idx) });
  },

  onSlotChange(e) {
    this.setData({ slotIndex: Number(e.detail.value) });
  },

  onDateChange(e) {
    this.setData({ reserveDate: e.detail.value });
  },

  onNameInput(e) { this.setData({ contactName: e.detail.value }); },
  onPhoneInput(e) { this.setData({ contactPhone: e.detail.value }); },
  onNoteInput(e) { this.setData({ note: e.detail.value }); },

  async submitOrder() {
    if (this.data.submitting) return;
    const { draft, points, pointIndex, scheduleTypes, scheduleIndex } = this.data;
    if (pointIndex < 0 || !points[pointIndex]) {
      wx.showToast({ title: '请选择配送点', icon: 'none' });
      return;
    }
    if (!this.data.contactName.trim()) {
      wx.showToast({ title: '请填写联系人', icon: 'none' });
      return;
    }
    if (!/^1\d{10}$/.test(this.data.contactPhone.trim())) {
      wx.showToast({ title: '请填写正确的手机号', icon: 'none' });
      return;
    }

    const schedule = scheduleTypes[scheduleIndex].key;
    const reserveTime = schedule === 'reserve'
      ? this.data.reserveDate + ' ' + this.data.timeSlots[this.data.slotIndex]
      : '';

    this.setData({ submitting: true, error: '' });
    const { data: sessionData, error: sErr } = await getApp().ensureSession();
    if (sErr || !sessionData) {
      this.setData({ submitting: false, error: '登录已失效，请重新登录' });
      return;
    }

    const point = points[pointIndex];
    const orderPayload = {
      order_no: makeOrderNo(),
      merchant_id: draft.merchantId,
      merchant_name: draft.merchantName,
      items: JSON.stringify(draft.items),
      total_amount: draft.totalAmount,
      schedule_type: schedule,
      reserve_time: reserveTime,
      delivery_point: point.name,
      delivery_note: this.data.note,
      contact_name: this.data.contactName.trim(),
      contact_phone: this.data.contactPhone.trim(),
      status: STATUS.UNPAID,
    };

    const { orders } = require('../../utils/store');
    const res = await orders.create(orderPayload);
    if (res.error || !res.data) {
      this.setData({ submitting: false, error: (res.error && res.error.message) || '下单失败，请重试' });
      return;
    }
    wx.removeStorageSync('campus_checkout_draft');
    this.setData({ submitting: false });
    wx.redirectTo({ url: '/pages/payment/payment?orderId=' + res.data.id });
  },
});
