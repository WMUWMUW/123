const { dishes, merchants, orders, STATUS_TEXT } = require('../../utils/store');

const CATEGORIES = ['招牌推荐', '主食', '小吃', '饮品', '甜品', '其他'];

Page({
  data: {
    merchantId: 0,
    merchant: null,
    activeTab: 'dishes',
    // 菜品
    dishList: [],
    categories: CATEGORIES,
    catIndex: 0,
    showDishForm: false,
    editingId: null,
    dishName: '',
    dishPrice: '',
    dishCategory: '招牌推荐',
    dishDesc: '',
    dishStock: '999',
    // 订单
    orderList: [],
    loading: false,
    error: '',
  },

  async onLoad(options) {
    this.merchantId = Number(options.id);
    await this.loadMerchant();
  },

  async onShow() {
    if (this.merchantId) await this.loadAll();
  },

  async loadMerchant() {
    const res = await merchants.list();
    if (!res.error) {
      this.setData({ merchant: (res.data || []).find((m) => m.id === this.merchantId) || null });
    }
  },

  async loadAll() {
    await Promise.all([this.loadDishes(), this.loadOrders()]);
  },

  async loadDishes() {
    this.setData({ loading: true, error: '' });
    const res = await dishes.list();
    if (res.error) {
      this.setData({ loading: false, error: res.error.message || '菜品加载失败' });
      return;
    }
    const list = (res.data || []).filter((d) => d.merchant_id === this.merchantId);
    this.setData({ loading: false, dishList: list });
  },

  async loadOrders() {
    const res = await orders.list();
    if (res.error) return;
    const list = (res.data || [])
      .filter((o) => o.merchant_id === this.merchantId && o.status !== 'unpaid')
      .map((o) => {
        let items = [];
        try { items = JSON.parse(o.items || '[]'); } catch (e) { items = []; }
        return {
          ...o,
          statusText: STATUS_TEXT[o.status] || o.status,
          itemSummary: items.map((i) => i.name + '×' + i.qty).join('、'),
          totalWithFee: Number(o.total_amount) + 2,
        };
      });
    this.setData({ orderList: list });
  },

  onTabTap(e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab });
  },

  openDishForm() {
    this.setData({
      showDishForm: true,
      editingId: null,
      dishName: '',
      dishPrice: '',
      dishCategory: '招牌推荐',
      dishDesc: '',
      dishStock: '999',
      catIndex: 0,
    });
  },

  closeDishForm() {
    this.setData({ showDishForm: false });
  },

  noop() {},

  editDish(e) {
    const id = e.currentTarget.dataset.id;
    const dish = this.data.dishList.find((d) => d.id === id);
    if (!dish) return;
    const catIdx = Math.max(0, this.data.categories.indexOf(dish.category || '其他'));
    this.setData({
      showDishForm: true,
      editingId: dish.id,
      dishName: dish.name,
      dishPrice: String(dish.price),
      dishCategory: dish.category || '其他',
      dishDesc: dish.description || '',
      dishStock: String(dish.stock),
      catIndex: catIdx,
    });
  },

  onCatChange(e) {
    const idx = Number(e.detail.value);
    this.setData({ catIndex: idx, dishCategory: this.data.categories[idx] });
  },

  onFieldInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [field]: e.detail.value });
  },

  async saveDish() {
    const { dishName, dishPrice, dishCategory, dishDesc, dishStock, editingId } = this.data;
    if (!dishName.trim()) {
      wx.showToast({ title: '请填写菜品名称', icon: 'none' });
      return;
    }
    const price = Number(dishPrice);
    if (!price || price <= 0) {
      wx.showToast({ title: '请填写正确的价格', icon: 'none' });
      return;
    }
    const payload = {
      merchant_id: this.merchantId,
      name: dishName.trim(),
      category: dishCategory,
      price: price,
      description: dishDesc.trim(),
      stock: Number(dishStock) || 999,
      status: 'on',
    };
    let res;
    if (editingId) {
      res = await dishes.update(editingId, payload);
    } else {
      res = await dishes.create(payload);
    }
    if (res.error) {
      wx.showToast({ title: '保存失败', icon: 'none' });
      return;
    }
    this.setData({ showDishForm: false });
    wx.showToast({ title: '已保存', icon: 'success' });
    await this.loadDishes();
  },

  async toggleDish(e) {
    const id = e.currentTarget.dataset.id;
    const dish = this.data.dishList.find((d) => d.id === id);
    if (!dish) return;
    const next = dish.status === 'on' ? 'off' : 'on';
    const res = await dishes.update(id, { status: next });
    if (!res.error) await this.loadDishes();
  },

  async removeDish(e) {
    const id = e.currentTarget.dataset.id;
    const modal = await wx.showModal({ title: '删除菜品', content: '确定删除这个菜品吗？', confirmColor: '#ff6a3d' });
    if (!modal.confirm) return;
    const res = await dishes.remove(id);
    if (!res.error) {
      wx.showToast({ title: '已删除', icon: 'success' });
      await this.loadDishes();
    }
  },

  goOrderDetail(e) {
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + e.currentTarget.dataset.id });
  },
});
