const session = require('../../utils/session');

Page({
  data: {
    authState: 'checking',
    user: null,
    roles: [],
    roleNames: [],
    myMerchant: null,
    myRider: null,
  },

  async onShow() {
    await this.restore();
  },

  async restore() {
    this.setData({ authState: 'checking' });
    const { data: sData, error } = await getApp().ensureSession();
    if (error || !sData) {
      getApp().resetSession();
      this.setData({ authState: 'signed-out', user: null });
      return;
    }
    const info = await session.detectRoles();
    const roleNames = info.roles.map((r) => (r === 'merchant' ? '入驻商家' : r === 'rider' ? '配送骑手' : ''));
    const name = sData.user.name || '校园用户';
    this.setData({
      authState: 'signed-in',
      user: { ...sData.user, initial: name.charAt(0) },
      roles: info.roles,
      roleNames,
      myMerchant: info.myMerchant || null,
      myRider: info.myRider || null,
    });
  },

  async onSignedIn() {
    getApp().resetSession();
    await this.restore();
  },

  navigate(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) {
      wx.showToast({ title: '功能即将开放', icon: 'none' });
      return;
    }
    wx.navigateTo({ url });
  },

  goAdmin() {
    if (this.data.myMerchant) {
      wx.navigateTo({ url: '/pages/merchant-admin/merchant-admin?id=' + this.data.myMerchant.id });
    } else {
      wx.navigateTo({ url: '/pages/merchant-apply/merchant-apply' });
    }
  },

  goRider() {
    if (this.data.myRider) {
      wx.navigateTo({ url: '/pages/rider-hall/rider-hall' });
    } else {
      wx.navigateTo({ url: '/pages/rider-apply/rider-apply' });
    }
  },

  async doLogout() {
    const res = await wx.showModal({ title: '退出登录', content: '确定退出当前账号吗？' });
    if (!res.confirm) return;
    await session.signOut();
    getApp().resetSession();
    await this.restore();
  },
});
