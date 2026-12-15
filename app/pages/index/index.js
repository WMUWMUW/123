const session = require('../../utils/session');
const { merchants } = require('../../utils/store');

const EMOJIS = ['🍜', '🍔', '🧋', '🍚', '🍕', '🥗', '🍢', '🍰'];
const COLORS = ['#fff2e8', '#e8f3ff', '#f3eaff', '#eafaf0', '#fff6d9', '#ffecef'];

Page({
  data: {
    authState: 'checking',
    categories: ['全部', '快餐便当', '奶茶饮品', '面食粉馆', '小吃夜宵', '甜品烘焙'],
    activeCategory: '全部',
    allMerchants: [],
    merchants: [],
    loading: false,
    error: '',
  },

  async onShow() {
    await this.restore();
  },

  async restore() {
    this.setData({ authState: 'checking' });
    const { data: sessionData, error } = await getApp().ensureSession();
    if (error || !sessionData) {
      getApp().resetSession();
      this.setData({ authState: 'signed-out', merchants: [] });
      return;
    }
    session.saveProfile({
      name: sessionData.user.name || '',
      email: sessionData.user.email || '',
    });
    this.setData({ authState: 'signed-in' });
    await this.loadMerchants();
  },

  async onSignedIn() {
    getApp().resetSession();
    await this.restore();
  },

  async loadMerchants() {
    this.setData({ loading: true, error: '' });
    const res = await merchants.list();
    if (res.error) {
      this.setData({ loading: false, error: res.error.message || '商家加载失败' });
      return;
    }
    const list = (res.data || []).map((m, i) => ({
      ...m,
      emoji: EMOJIS[i % EMOJIS.length],
      color: COLORS[i % COLORS.length],
    }));
    this.setData({ loading: false, allMerchants: list });
    this.applyFilter();
  },

  applyFilter() {
    const cat = this.data.activeCategory;
    const kw = (this.data.keyword || '').trim();
    let list = this.data.allMerchants;
    if (cat !== '全部') {
      list = list.filter((m) => m.category === cat);
    }
    if (kw) {
      list = list.filter((m) => (m.name || '').indexOf(kw) >= 0);
    }
    this.setData({ merchants: list });
  },

  onCategoryTap(e) {
    this.setData({ activeCategory: e.currentTarget.dataset.name });
    this.applyFilter();
  },

  onKeywordInput(e) {
    this.setData({ keyword: e.detail.value });
    this.applyFilter();
  },

  onMerchantTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/merchant/merchant?id=' + id });
  },

  goApplyMerchant() {
    wx.navigateTo({ url: '/pages/merchant-apply/merchant-apply' });
  },
});
