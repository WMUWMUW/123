// 会话与角色辅助：会话缓存 + 判断当前用户在商家/骑手表的身份。
const { cloud } = require('./cloud');
const { merchants, riders } = require('./store');

const ROLE_KEY = 'campus_delivery_active_role';
const PROFILE_KEY = 'campus_delivery_profile';

async function getSession() {
  return cloud.auth.getSession();
}

async function signOut() {
  await cloud.auth.signOut();
  wx.removeStorageSync(PROFILE_KEY);
}

function saveProfile(profile) {
  wx.setStorageSync(PROFILE_KEY, profile || {});
}

function getProfile() {
  return wx.getStorageSync(PROFILE_KEY) || {};
}

// 检测当前用户的身份：可能是商家、骑手或普通顾客（可多重身份）
async function detectRoles() {
  const { data: session, error } = await getSession();
  if (error || !session) return { roles: [], uid: '' };
  const uid = session.user.id;
  const [mRes, rRes] = await Promise.all([
    merchants.list(),
    riders.list(),
  ]);
  const myMerchant = (mRes.data || []).find((m) => m.owner_id === uid) || null;
  const myRider = (rRes.data || []).find((r) => r.owner_id === uid) || null;
  const roles = [];
  if (myMerchant) roles.push('merchant');
  if (myRider) roles.push('rider');
  return { roles, uid, myMerchant, myRider, user: session.user };
}

function getActiveRole() {
  return wx.getStorageSync(ROLE_KEY) || 'customer';
}

function setActiveRole(role) {
  wx.setStorageSync(ROLE_KEY, role);
}

module.exports = {
  cloud,
  getSession,
  signOut,
  saveProfile,
  getProfile,
  detectRoles,
  getActiveRole,
  setActiveRole,
};
