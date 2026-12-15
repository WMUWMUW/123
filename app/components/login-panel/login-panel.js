// 登录组件：微信一键登录（wx.login + signInWithWechat）或邮箱验证码登录。
// 邮箱验证码的发送与验证是两个动作；验证只使用当前邮箱对应的已发送结果。
// 任一方式成功后触发 signedin 事件，由页面重置会话缓存并重新加载。
// 依赖 utils/cloud.js 导出的 { cloud }（createMiniProgramWorkBuddyCloud 创建的唯一实例）。

const { cloud } = require('../../utils/cloud');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTDOWN_SECONDS = 60;

Component({
    data: {
        email: '',
        code: '',
        sending: false,
        submitting: false,
        wechatLoggingIn: false,
        countdown: 0,
        tip: '',
        error: '',
    },

    lifetimes: {
        attached() {
            this.alive = true;
        },
        detached() {
            this.alive = false;
            this.stopCountdown();
        },
    },

    methods: {
        // 微信授权登录：wx.login 拿 code，交给云服务换取会话。
        // code 与会话都不落盘、不写日志；appid 取当前运行时，避免硬编码。
        async onWechatLogin() {
            if (this.data.wechatLoggingIn) {
                return;
            }
            this.setData({ wechatLoggingIn: true, error: '', tip: '' });
            wx.login({
                success: async ({ code }) => {
                    let result;
                    try {
                        const appid = wx.getAccountInfoSync().miniProgram.appId;
                        result = await cloud.auth.signInWithWechat(code, appid);
                    } catch (error) {
                        console.error('[WorkBuddy Cloud] login failed', JSON.stringify({
                            stage: 'wechat-login-handler',
                            message: (error && error.message) || '微信登录失败，请重试',
                        }));
                        if (this.alive === false) return;
                        this.setData({ wechatLoggingIn: false, error: '微信登录失败，请重试' });
                        return;
                    }
                    if (this.alive === false) {
                        return;
                    }
                    this.setData({ wechatLoggingIn: false });
                    if (result.error) {
                        this.setData({ error: result.error.message || '微信登录失败，请重试' });
                        return;
                    }
                    this.triggerEvent('signedin');
                },
                fail: (error) => {
                    console.error('[WorkBuddy Cloud] login failed', JSON.stringify({
                        stage: 'wx.login',
                        message: (error && error.errMsg) || '微信登录失败',
                    }));
                    if (this.alive === false) {
                        return;
                    }
                    this.setData({ wechatLoggingIn: false, error: '微信登录失败，请重试' });
                },
            });
        },

        onEmailInput(event) {
            this.setData({ email: event.detail.value, error: '' });
        },

        onCodeInput(event) {
            this.setData({ code: event.detail.value, error: '' });
        },

        async sendCode() {
            if (this.data.sending || this.data.countdown > 0) {
                return;
            }
            const email = (this.data.email || '').trim();
            if (!EMAIL_RE.test(email)) {
                this.setData({ error: '请输入正确的邮箱地址' });
                return;
            }
            this.setData({ sending: true, error: '', tip: '' });
            let sent;
            try {
                sent = await cloud.auth.sendOtp({ email: email });
            } catch (error) {
                sent = { data: null, error: { message: '' } };
            }
            if (this.alive === false) {
                return;
            }
            this.setData({ sending: false });
            if (sent.error) {
                this.setData({ error: sent.error.message || '验证码发送失败，请重试' });
                return;
            }
            this.challenge = {
                email: email,
                verificationId: sent.data.verificationId,
                isExistingUser: sent.data.isExistingUser,
            };
            this.setData({ tip: '验证码已发送，请查收邮件', countdown: COUNTDOWN_SECONDS });
            this.startCountdown();
        },

        async submit() {
            if (this.data.submitting) {
                return;
            }
            const email = (this.data.email || '').trim();
            const code = (this.data.code || '').trim();
            if (!EMAIL_RE.test(email)) {
                this.setData({ error: '请输入正确的邮箱地址' });
                return;
            }
            if (code === '') {
                this.setData({ error: '请输入邮箱收到的验证码' });
                return;
            }
            const pending = this.challenge;
            if (!pending || pending.email !== email) {
                this.setData({ error: '请先获取当前邮箱的验证码' });
                return;
            }
            this.setData({ submitting: true, error: '', tip: '' });
            let completed;
            try {
                completed = await cloud.auth.verifyOtp({
                    email: pending.email,
                    verificationId: pending.verificationId,
                    isExistingUser: pending.isExistingUser,
                    token: code,
                });
            } catch (error) {
                completed = { data: null, error: { message: '' } };
            }
            if (this.alive === false) {
                return;
            }
            this.setData({ submitting: false });
            if (completed.error) {
                this.setData({ error: completed.error.message || '登录失败，请重试' });
                return;
            }
            this.challenge = null;
            this.setData({ code: '', tip: '' });
            this.triggerEvent('signedin');
        },

        startCountdown() {
            this.stopCountdown();
            this.countdownTimer = setInterval(() => {
                const next = this.data.countdown - 1;
                if (next <= 0) {
                    this.stopCountdown();
                    this.setData({ countdown: 0 });
                    return;
                }
                this.setData({ countdown: next });
            }, 1000);
        },

        stopCountdown() {
            if (this.countdownTimer) {
                clearInterval(this.countdownTimer);
                this.countdownTimer = null;
            }
        },
    },
});
