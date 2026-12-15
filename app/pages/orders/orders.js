const session = require('../../utils/session');
const { orders, riders, merchants, STATUS_TEXT } = require('../../utils/store');

const TABS = [
  { key: 'customer', label: '我的订单' },
  { key: 'merchant', label: '商家订单' },
  { key: 'rider', label: '骑手接单' },
];

const FILTERS = {
  customer: [
    { label: '全部', value: 'all' },
    { label: '待支付', value: 'unpaid' },
    { label: '进行中', value: 'active' },
    { label: '已送达', value: 'delivered' },
  ],
  merchant: [
    { label: '全部', value: 'all' },
    { label: '待接单', value: 'paid' },
    { label: '制作中', value: 'accepted' },
    { label: '待取餐', value: 'ready' },
  ],
  rider: [
    { label: '可接单', value: 'ready' },
    { label: '配送中', value: 'delivering' },
    { label: '已完成', value: 'delivered' },
  ],
};

Page({
  data: {
    authState: 'checking',
    tabs: TABS,
    activeTab: 'customer',
    availableRoles: ['customer'],
    filters: FILTERS.customer,
    activeFilter: 'all',
    allOrders: [],
    displayOrders: [],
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
      this.setData({ authState: 'signed-out' });
      return;
    }
    const { roles } = await session.detectRoles();
    const availableRoles = ['customer'].concat(roles.filter((r) => r !== 'customer'));
    let activeTab = session.getActiveRole();
    if (availableRoles.indexOf(activeTab) < 0) activeTab = 'customer';
    this.setData({
      authState: 'signed-in',
      availableRoles,
      activeTab,
      filters: FILTERS[activeTab],
      activeFilter: FILTERS[activeTab][0].value,
    });
    await this.loadOrders();
  },

  async onSignedIn() {
    getApp().resetSession();
    await this.restore();
  },

  onTabTap(e) {
    const tab = e.currentTarget.dataset.tab;
    session.setActiveRole(tab);
    this.setData({
      activeTab: tab,
      filters: FILTERS[tab],
      activeFilter: FILTERS[tab][0].value,
    });
    this.applyFilter();
  },

  onFilterTap(e) {
    this.setData({ activeFilter: e.currentTarget.dataset.value });
    this.applyFilter();
  },

  async loadOrders() {
    this.setData({ loading: true, error: '' });
    const res = await orders.list();
    if (res.error) {
      this.setData({ loading: false, error: res.error.message || '订单加载失败' });
      return;
    }
    const { data: sData } = await getApp().ensureSession();
    const uid = sData ? sData.user.id : '';
    let myMerchantIds = [];
    let myRiderId = null;
    if (this.data.availableRoles.indexOf('merchant') >= 0) {
      const mRes = await merchants.list();
      myMerchantIds = (mRes.data || []).filter((m) => m.owner_id === uid).map((m) => m.id);
    }
    if (this.data.availableRoles.indexOf('rider') >= 0) {
      const rRes = await riders.list();
      const myRider = (rRes.data || []).find((r) => r.owner_id === uid);
      myRiderId = myRider ? myRider.owner_id : null;
    }
    const list = (res.data || []).map((o) => {
      let items = [];
      try { items = JSON.parse(o.items || '[]'); } catch (e) { items = []; }
      const nameStr = items.map((i) => i.name + '×' + i.qty).join('、');
      return {
        ...o,
        statusText: STATUS_TEXT[o.status] || o.status,
        itemSummary: nameStr,
        totalWithFee: Number(o.total_amount) + 2,
      };
    });
    this.setData({
      loading: false,
      allOrders: list,
      uid,
      myMerchantIds,
      myRiderId,
    });
    this.applyFilter();
  },

  applyFilter() {
    const tab = this.data.activeTab;
    const filter = this.data.activeFilter;
    const { uid, myMerchantIds, myRiderId, allOrders } = this.data;
    let list = allOrders;
    if (tab === 'customer') {
      list = list.filter((o) => o.owner_id === uid);
    } else if (tab === 'merchant') {
      list = list.filter((o) => myMerchantIds.indexOf(o.merchant_id) >= 0);
    } else if (tab === 'rider') {
      list = list.filter((o) => o.status === 'ready' || o.rider_id === myRiderId);
    }

    if (filter === 'active') {
      list = list.filter((o) => ['paid', 'accepted', 'ready', 'delivering'].indexOf(o.status) >= 0);
    } else if (filter !== 'all') {
      list = list.filter((o) => o.status === filter);
    }
    this.setData({ displayOrders: list });
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + id });
  },

  goApplyMerchant() {
    wx.navigateTo({ url: '/pages/merchant-apply/merchant-apply' });
  },

  goApplyRider() {
    wx.navigateTo({ url: '/pages/rider-apply/rider-apply' });
  },

  goRiderHall() {
    wx.navigateTo({ url: '/pages/rider-hall/rider-hall' });
  },
});
