try {
  require('@tencent-ai/workbuddy-analytics').init({ applicationId: '__WORKBUDDY_APPLICATION_ID__' });
} catch (_) {}

const { cloud } = require('./utils/cloud');

App({
  globalData: {
    appName: '校园配送',
  },

  ensureSession() {
    if (!this.sessionPromise) {
      this.sessionPromise = cloud.auth.getSession();
    }
    return this.sessionPromise;
  },

  resetSession() {
    this.sessionPromise = null;
  },
});
