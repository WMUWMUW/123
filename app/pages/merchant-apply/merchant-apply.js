const session = require('../../utils/session');
const { merchants } = require('../../utils/store');

const CATEGORIES = ['快餐便当', '奶茶饮品', '面食粉馆', '小吃夜宵', '甜品烘焙'];

Page({
  data: {
    authState: 'checking',
    categories: CATEGORIES,
    catIndex: 0,
    name: '',
    phone: '',
    description: '',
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
    if (info.myMerchant) {
      this.setData({ authState: 'has-merchant', existing: info.myMerchant });
      return;
    }
    const profile = session.getProfile();
    this.setData({ authState: 'signed-in', phone: '', ownerName: profile.name || '' });
  },

  async onSignedIn() {
    getApp().resetSession();
    await this.restore();
  },

  onCatChange(e) { this.setData({ catIndex: Number(e.detail.value) }); },
  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onPhoneInput(e) { this.setData({ phone: e.detail.value }); },
  onDescInput(e) { this.setData({ description: e.detail.value }); },

  async submit() {
    if (this.data.submitting) return;
    const { name, phone, description, categories, catIndex } = this.data;
    if (!name.trim()) {
      wx.showToast({ title: '请填写店铺名称', icon: 'none' });
      return;
    }
    if (!/^1\d{10}$/.test(phone.trim())) {
      wx.showToast({ title: '请填写正确的手机号', icon: 'none' });
      return;
    }
    this.setData({ submitting: true, error: '' });
    const { data: sData } = await getApp().ensureSession();
    const ownerName = sData && sData.user.name ? sData.user.name : '';
    const res = await merchants.create({
      name: name.trim(),
      category: categories[catIndex],
      description: description.trim(),
      phone: phone.trim(),
      owner_name: ownerName,
      status: 'approved',
    });
    if (res.error || !res.data) {
      this.setData({ submitting: false, error: (res.error && res.error.message) || '入驻申请失败' });
      return;
    }
    this.setData({ submitting: false });
    wx.showToast({ title: '入驻成功', icon: 'success' });
    setTimeout(() => {
      wx.navigateTo({ url: '/pages/merchant-admin/merchant-admin?id=' + res.data.id });
    }, 700);
  },

  goAdmin() {
    wx.navigateTo({ url: '/pages/merchant-admin/merchant-admin?id=' + this.data.existing.id });
  },
});
