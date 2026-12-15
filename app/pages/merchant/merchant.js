const { merchants, dishes } = require('../../utils/store');

const EMOJIS = ['🍜', '🍔', '🧋', '🍚', '🍕', '🥗', '🍢', '🍰'];

Page({
  data: {
    merchant: null,
    dishGroups: [],
    activeCategory: '',
    cart: {},
    cartCount: 0,
    cartTotal: 0,
    loading: true,
    error: '',
  },

  async onLoad(options) {
    this.merchantId = Number(options.id);
    await this.load();
  },

  async load() {
    this.setData({ loading: true, error: '' });
    const mRes = await merchants.list();
    if (mRes.error) {
      this.setData({ loading: false, error: mRes.error.message || '加载失败' });
      return;
    }
    const merchant = (mRes.data || []).find((m) => m.id === this.merchantId) || null;
    const dRes = await dishes.list();
    if (dRes.error) {
      this.setData({ loading: false, error: dRes.error.message || '菜品加载失败' });
      return;
    }
    const dishList = (dRes.data || []).filter((d) => d.merchant_id === this.merchantId);
    const cats = [];
    dishList.forEach((d) => { if (cats.indexOf(d.category || '推荐') < 0) cats.push(d.category || '推荐'); });
    const dishGroups = cats.map((c) => ({
      name: c,
      items: dishList.filter((d) => (d.category || '推荐') === c).map((d, i) => ({
        ...d,
        qty: 0,
        emoji: EMOJIS[(d.id + i) % EMOJIS.length],
      })),
    }));
    this.setData({
      loading: false,
      merchant,
      dishGroups,
      activeCategory: cats[0] || '',
    });
  },

  onCategoryTap(e) {
    this.setData({ activeCategory: e.currentTarget.dataset.name });
  },

  plus(e) {
    const id = e.currentTarget.dataset.id;
    const cart = Object.assign({}, this.data.cart);
    cart[id] = (cart[id] || 0) + 1;
    this.syncCart(cart);
  },

  minus(e) {
    const id = e.currentTarget.dataset.id;
    const cart = Object.assign({}, this.data.cart);
    if (!cart[id]) return;
    cart[id] -= 1;
    if (cart[id] <= 0) delete cart[id];
    this.syncCart(cart);
  },

  syncCart(cart) {
    let count = 0;
    let total = 0;
    const dishGroups = this.data.dishGroups.map((g) => ({
      ...g,
      items: g.items.map((d) => {
        const q = cart[d.id] || 0;
        count += q;
        total += Number(d.price) * q;
        return { ...d, qty: q };
      }),
    }));
    this.setData({ cart, dishGroups, cartCount: count, cartTotal: total });
  },

  goCheckout() {
    if (this.data.cartCount === 0) return;
    const items = [];
    const allDishes = [];
    this.data.dishGroups.forEach((g) => g.items.forEach((d) => allDishes.push(d)));
    Object.keys(this.data.cart).forEach((id) => {
      const dish = allDishes.find((d) => String(d.id) === String(id));
      if (dish) {
        items.push({ dish_id: dish.id, name: dish.name, price: Number(dish.price), qty: this.data.cart[id] });
      }
    });
    const payload = {
      merchantId: this.data.merchant.id,
      merchantName: this.data.merchant.name,
      items,
      totalAmount: this.data.cartTotal,
    };
    wx.setStorageSync('campus_checkout_draft', payload);
    wx.navigateTo({ url: '/pages/checkout/checkout' });
  },
});
