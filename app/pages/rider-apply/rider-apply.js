const session = require('../../utils/session');
const { riders } = require('../../utils/store');

Page({
  data: {
    authState: 'checking',
    name: '',
    phone: '',
    submitting: false,
    error: '',
    existing: null,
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
    if (info.myRider) {
      this.setData({ authState: 'has-rider', existing: info.myRider });
      return;
    }
    this.setData({ authState: 'signed-in' });
  },

  async onSignedIn() {
    getApp().resetSession();
    await this.restore();
  },

  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onPhoneInput(e) { this.setData({ phone: e.detail.value }); },

  async submit() {
    if (this.data.submitting) return;
    const { name, phone } = this.data;
    if (!name.trim()) {
      wx.showToast({ title: '请填写姓名', icon: 'none' });
      return;
    }
    if (!/^1\d{10}$/.test(phone.trim())) {
      wx.showToast({ title: '请填写正确的手机号', icon: 'none' });
      return;
    }
    this.setData({ submitting: true, error: '' });
    const { data: sData } = await getApp().ensureSession();
    const ownerName = sData && sData.user.name ? sData.user.name : '';
    const res = await riders.create({
      name: name.trim(),
      phone: phone.trim(),
      owner_name: ownerName,
      status: 'active',
    });
    if (res.error || !res.data) {
      this.setData({ submitting: false, error: (res.error && res.error.message) || '申请失败' });
      return;
    }
    this.setData({ submitting: false });
    wx.showToast({ title: '加入成功', icon: 'success' });
    setTimeout(() => {
      wx.redirectTo({ url: '/pages/rider-hall/rider-hall' });
    }, 700);
  },

  goHall() {
    wx.navigateTo({ url: '/pages/rider-hall/rider-hall' });
  },
});
