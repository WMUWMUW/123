const session = require('../../utils/session');
const { notifications, orders } = require('../../utils/store');

const TYPE_ICON = {
  new_order: '🔔',
  order_accepted: '👨‍🍳',
  order_ready: '🍱',
  rider_assigned: '🛵',
  order_delivered: '✅',
};

Page({
  data: {
    authState: 'checking',
    notifications: [],
    loading: false,
    error: '',
  },

  async onShow() {
    await this.restore();
  },

  async restore() {
    this.setData({ authState: 'checking' });
    const { data: sData, error } = await getApp().ensureSession();
    if (error || !sData) {
      getApp().resetSession();
      this.setData({ authState: 'signed-out', notifications: [] });
      return;
    }
    this.setData({ authState: 'signed-in' });
    await this.loadNotifications();
  },

  async onSignedIn() {
    getApp().resetSession();
    await this.restore();
  },

  async loadNotifications() {
    this.setData({ loading: true, error: '' });
    const res = await notifications.list();
    if (res.error) {
      this.setData({ loading: false, error: res.error.message || '消息加载失败' });
      return;
    }
    const list = (res.data || []).map((n) => ({
      ...n,
      icon: TYPE_ICON[n.type] || '📢',
      time: this.formatTime(n.created_at),
    }));
    this.setData({ loading: false, notifications: list });
  },

  formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  },

  async goOrder(e) {
    const id = e.currentTarget.dataset.order;
    const nId = e.currentTarget.dataset.nid;
    const notif = this.data.notifications.find((n) => n.id === nId);
    if (notif && !notif.is_read) {
      await notifications.update(nId, { is_read: true });
      this.setData({
        notifications: this.data.notifications.map((n) => (n.id === nId ? { ...n, is_read: true } : n)),
      });
    }
    if (id) {
      wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + id });
    }
  },

  async markAllRead() {
    const unread = this.data.notifications.filter((n) => !n.is_read);
    if (unread.length === 0) return;
    await Promise.all(unread.map((n) => notifications.update(n.id, { is_read: true })));
    this.setData({
      notifications: this.data.notifications.map((n) => ({ ...n, is_read: true })),
    });
    wx.showToast({ title: '已全部标为已读', icon: 'success' });
  },
});
