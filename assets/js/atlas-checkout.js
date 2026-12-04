(function () {
    'use strict';

    const config = window.ATLAS_SUPABASE_CONFIG;
    const sdk = window.supabase;
    const turnstileApi = window.AtlasTurnstile;
    const fxApi = window.ATLASCurrencyFX;

    const rawLocale = (
        (window.ATLAS && window.ATLAS.Shell && window.ATLAS.Shell.currentLang) ||
        document.documentElement.lang ||
        'zh-cn'
    ).toLowerCase();
    const locale = rawLocale.startsWith('zh-hk') ? 'zh-hk'
        : rawLocale.startsWith('zh-tw') ? 'zh-tw'
        : rawLocale.startsWith('ja') ? 'ja'
        : rawLocale.startsWith('ko') ? 'ko'
        : rawLocale.startsWith('en') ? 'en'
        : 'zh-cn';

    const STEP_UP_MAX_AGE_SECONDS = 10 * 60;
    const CATALOG = {
        plus: { name: 'Plus', tokens: '8M / mo', chats: '1,000 / mo', agents: '180 / mo', reasoning: 'Extra', memory: '5,000 / 1,200 docs', ocr: '200 / day · 6 devices', workMode: true },
        pro: { name: 'Pro', tokens: '30M / mo', chats: '4,000 / mo', agents: '800 / mo', reasoning: 'Ultra', memory: '25,000 / 6,000 docs', ocr: 'Unlimited · 15 devices', workMode: true },
        pro_plus: { name: 'Pro+', tokens: '100M / mo', chats: '12,000 / mo', agents: '3,000 / mo', reasoning: 'Ultra', memory: '100,000 / 30,000 docs', ocr: 'Unlimited · Unlimited', workMode: true },
        max: { name: 'Max', tokens: '300M / mo', chats: '40,000 / mo', agents: '10,000 / mo', reasoning: 'Max (1M Orvynt)', memory: 'Unlimited', ocr: 'Unlimited · Unlimited', workMode: true },
        ultra: { name: 'Ultra', tokens: '1,000M (1B) / mo', chats: '150,000 / mo', agents: '30,000 / mo', reasoning: 'Max VIP Lane', memory: 'Unlimited', ocr: 'Unlimited · Unlimited', workMode: true }
    };

    const COPY = {
        'zh-cn': {
            titleTpl: (n) => `升级到 ATLAS ${n}`,
            planHeadingTpl: (n) => `ATLAS ${n} 订阅计划`,
            perMonth: ' / 月', perYear: ' / 年',
            monthlyOpt: '按月付费', annualOpt: '按年付费（省 ~17%）',
            personalOpt: '个人账户 (Personal)', businessOpt: '企业账户 (Business)',
            signedOutBadge: '未登录',
            signedOutDesc: '请先登录 ATLAS 账户后再完成支付二次安全核验。',
            waitingLoginBadge: '等待登录',
            signedInBadge: '已登录',
            signedInDesc: (label) => `当前付款账户：${label}`,
            activeTierSuffix: (t) => ` · 当前等级：${t}`,
            otpValidBadge: (m) => `已核验（约 ${m} 分钟有效）`,
            otpValidDesc: '当前会话已含 10 分钟内的 OTP 二次验证凭证，完成下方 Turnstile 验证即可提交加密结账。',
            otpNeededBadge: '待二次验证',
            otpNeededEmail: (em) => `请点击发送向账户邮箱 ${em} 获取 6 位安全验证码（需先完成下方人机校验）。`,
            otpNeededPhone: (ph) => `请点击发送向绑定手机 ${ph} 获取 6 位短信验证码（需先完成下方人机校验）。`,
            turnstileMissing: '待配置 Site Key', turnstileOk: '人机校验通过', turnstileWait: '等待人机验证',
            railNotes: {
                card: '银行卡信息（Visa、Mastercard、American Express、Discover、银联 UnionPay、JCB）将在安全校验通过后由 Creem PCI-DSS Level 1 托管收银台收集，ATLAS 不存储原始卡号或 CVV。',
                local_wallet: '区域银行与本地钱包（Alipay、WeChat Pay、银联云闪付及即时银行扣款）将根据所选货币与地区在 Creem 托管收银台动态呈现。',
                apple_pay: '已选中 Apple Pay 快捷通道：完成下方身份核验与账单地址后，将在托管收银台直接拉起 Apple Pay 生物认证支付。',
                google_pay: '已选中 Google Pay 快捷通道：完成下方安全核验后，将在托管收银台拉起 Google Pay 一键付款。',
                paypal: '已选中 PayPal 快捷通道：完成下方安全核验后，将跳转至包含 PayPal 结算的加密收银台。'
            },
            submitBtn: (amt) => `完成安全核验并继续支付 ${amt}`,
            submitting: '正在核验双重身份并创建加密订单…',
            sendOtp: '发送 6 位安全验证码', resendOtp: '重新发送 6 位安全验证码', resendCooldown: (s) => `重新发送 (${s}s)`,
            sendingOtp: '正在发送…', verifyingOtp: '核验中…', verifyOtpBtn: '核验二次验证码',
            errTurnstileMissing: '请先在 assets/js/supabase-config.js 配置 Turnstile Site Key。',
            errTurnstileWait: '请先完成下方 Cloudflare Turnstile 人机校验。',
            errOtpNeeded: '请先完成第 2 步「6 位 OTP 二次验证」。',
            errSignInFirst: '请先登录您的 ATLAS 账户。',
            errConsent1: '请勾选服务条款、隐私政策及 AI 内容合规声明。',
            errConsent2: '请勾选自动续费及数字软件即时交付授权框。',
            errInvalidOtp: '请输入 6 至 8 位数字验证码。',
            errSentEmail: (em) => `6 位安全验证码已发送至 ${em}，验证后请再次点击下方 Turnstile 人机验证即可付款。`,
            errSentPhone: (ph) => `6 位短信验证码已发送至 ${ph}，验证后请再次点击下方 Turnstile 人机验证即可付款。`,
            errOtpVerified: '二次 OTP 核验通过！请完成下方 Turnstile 人机校验并点击支付按钮。',
            errRedirectHost: '后端返回的收银台域名未通过安全白名单校验。',
            errCreateOrder: '创建订单失败，请检查二次验证与支付配置。',
            errSdk: 'Supabase 客户端配置不可用，无法创建安全订单。',
            redirecting: '双重身份与风控核验已全部通过，正在前往加密收银台…',
            orderPaidBadge: '已支付并激活',
            orderPaidDetail: (id, tier) => `订单 ${id} 已通过 Webhook 签名校验入库，${tier} 权益已实时生效！`,
            orderPendingBadge: '等待回调确认',
            orderPendingDetail: (id) => `订单 ${id} 正在等待支付网关签名回调（约 2–10 秒），点击刷新按钮查询最新状态。`,
            orderFailedDetail: (id, st) => `订单 ${id} 状态为 ${st}，如需重购请在页面重新发起。`,
            tree: [
                { title: 'AI 模型与月度算力', rows: (s) => [['月度云端 Token 池', s.tokens], ['云端对话次数上限', s.chats], ['最高推理深度', s.reasoning], ['端侧 MLX 与 BYOK 密钥', '0 云端消耗 ($0)']] },
                { title: '智能体协同与安全工程', rows: (s) => [['自主 Agent 月度执行', s.agents], ['工程 Work / Diff 模式', s.workMode ? '已包含' : '需升级'], ['PreToolUse 脱敏与人工审批', '已内置']] },
                { title: '知识库、OCR 与多端同步', rows: (s) => [['长期记忆与文档上限', s.memory], ['Vision OCR 与语音纪要', s.ocr], ['跨设备实时增量同步', 'iOS · macOS · Web']] }
            ]
        },
        'zh-hk': {
            titleTpl: (n) => `升級至 ATLAS ${n}`,
            planHeadingTpl: (n) => `ATLAS ${n} 訂閱計劃`,
            perMonth: ' / 月', perYear: ' / 年',
            monthlyOpt: '按月付費', annualOpt: '按年付費（慳 ~17%）',
            personalOpt: '個人帳戶 (Personal)', businessOpt: '企業帳戶 (Business)',
            signedOutBadge: '未登入', signedOutDesc: '請先登入 ATLAS 帳戶再完成支付二次安全核驗。',
            waitingLoginBadge: '等待登入', signedInBadge: '已登入',
            signedInDesc: (label) => `目前付款帳戶：${label}`, activeTierSuffix: (t) => ` · 目前等級：${t}`,
            otpValidBadge: (m) => `已核驗（約 ${m} 分鐘有效）`,
            otpValidDesc: '目前已確認 10 分鐘內 OTP 憑證，完成下方 Turnstile 核驗即可前往加密收銀台。',
            otpNeededBadge: '待二次驗證',
            otpNeededEmail: (em) => `請點擊發送至帳戶電郵 ${em} 獲取 6 位驗證碼（須先通過下方人機驗證）。`,
            otpNeededPhone: (ph) => `請點擊發送至手提電話 ${ph} 獲取 6 位驗證碼（須先通過下方人機驗證）。`,
            turnstileMissing: '待設定 Site Key', turnstileOk: '人機校驗通過', turnstileWait: '等待人機驗證',
            railNotes: {
                card: 'Visa、Mastercard、Amex、Discover、銀聯卡及 JCB 資料將在通過安全驗證後由 Creem PCI-DSS Level 1 託管頁面處理，ATLAS 本站不保存卡號。',
                local_wallet: '區域銀行及本地錢包（AlipayHK / Alipay / WeChat Pay / 銀聯）將按所選地區於 Creem 託管收銀台顯示。',
                apple_pay: '已選 Apple Pay 快捷通道：完成安全核驗後將在託管收銀台直接喚起 Apple Pay 生物認證付款。',
                google_pay: '已選 Google Pay 快捷通道：完成安全核驗後將在託管收銀台直接喚起 Google Pay 付款。',
                paypal: '已選 PayPal 快捷通道：完成安全核驗後將前往支援 PayPal 之安全收銀台。'
            },
            submitBtn: (amt) => `完成安全核驗並繼續付款 ${amt}`,
            submitting: '正在核驗雙重身份並建立加密訂單…',
            sendOtp: '發送 6 位安全驗證碼', resendOtp: '重新發送驗證碼', resendCooldown: (s) => `重新發送 (${s}s)`,
            sendingOtp: '正在發送…', verifyingOtp: '核驗中…', verifyOtpBtn: '核驗二次驗證碼',
            errTurnstileMissing: '請先配置 Turnstile Site Key。', errTurnstileWait: '請先完成 Cloudflare Turnstile 人機核驗。',
            errOtpNeeded: '請先完成第 2 步 6 位 OTP 二次驗證。', errSignInFirst: '請先登入你的 ATLAS 帳戶。',
            errConsent1: '請勾選服務條款、私隱政策與禁止 NSFW 聲明。', errConsent2: '請勾選自動續訂與即時數碼交付確認框。',
            errInvalidOtp: '請輸入 6 至 8 位數字驗證碼。',
            errSentEmail: (em) => `6 位驗證碼已寄至 ${em}，驗證後請再刷新下方人機驗證。`,
            errSentPhone: (ph) => `6 位短訊驗證碼已發送至 ${ph}，驗證後請再刷新下方人機驗證。`,
            errOtpVerified: '二次 OTP 核驗通過！請完成下方 Turnstile 核驗並繼續付款。',
            errRedirectHost: '收銀台域名未通過安全白名單。', errCreateOrder: '建立訂單失敗，請稍後重試。', errSdk: 'Supabase 設定無效。',
            redirecting: '雙重安全驗證已通過，正在前往安全收銀台…',
            orderPaidBadge: '已付款並生效', orderPaidDetail: (id, tier) => `訂單 ${id} 已完成入庫，${tier} 權益已即時開通！`,
            orderPendingBadge: '等待 Webhook 確認', orderPendingDetail: (id) => `訂單 ${id} 正等待支付網關確認回調（約 2–10 秒）。`,
            orderFailedDetail: (id, st) => `訂單 ${id} 狀態：${st}。`,
            tree: [
                { title: 'AI 模型與月度算力', rows: (s) => [['月度雲端 Token 池', s.tokens], ['雲端對話上限', s.chats], ['最高推理深度', s.reasoning], ['Apple Silicon MLX & BYOK', '0 雲端消耗 ($0)']] },
                { title: '智能體協同與安全工程', rows: (s) => [['自主 Agent 執行額度', s.agents], ['工程 Work / Diff 模式', s.workMode ? '已包含' : '須升級'], ['PreToolUse 脫敏與人工審批', '已內建']] },
                { title: '知識庫、OCR 與多端同步', rows: (s) => [['長期記憶與文件上限', s.memory], ['Vision OCR 與語音紀要', s.ocr], ['跨裝置即時增量同步', 'iOS · macOS · Web']] }
            ]
        },
        'zh-tw': {
            titleTpl: (n) => `升級至 ATLAS ${n}`,
            planHeadingTpl: (n) => `ATLAS ${n} 訂閱方案`,
            perMonth: ' / 月', perYear: ' / 年',
            monthlyOpt: '按月計費', annualOpt: '按年計費（省 ~17%）',
            personalOpt: '個人帳戶 (Personal)', businessOpt: '企業帳戶 (Business)',
            signedOutBadge: '未登入', signedOutDesc: '請先登入 ATLAS 帳戶再完成付款二次安全核驗。',
            waitingLoginBadge: '等待登入', signedInBadge: '已登入',
            signedInDesc: (label) => `目前付款帳戶：${label}`, activeTierSuffix: (t) => ` · 目前等級：${t}`,
            otpValidBadge: (m) => `已核驗（約 ${m} 分鐘有效）`,
            otpValidDesc: '目前已確認 10 分鐘內 OTP 憑證，完成下方 Turnstile 核驗即可前往加密結帳台。',
            otpNeededBadge: '待二次驗證',
            otpNeededEmail: (em) => `請點擊寄送至帳戶信箱 ${em} 取得 6 位驗證碼（須先通過下方人機驗證）。`,
            otpNeededPhone: (ph) => `請點擊發送至綁定手機 ${ph} 取得 6 位驗證碼（須先通過下方人機驗證）。`,
            turnstileMissing: '待設定 Site Key', turnstileOk: '人機驗證通過', turnstileWait: '等待人機驗證',
            railNotes: {
                card: 'Visa、Mastercard、Amex、Discover、銀聯卡與 JCB 資訊將在通過安全驗證後由 Creem PCI-DSS Level 1 託管頁面處理，ATLAS 本站不保留完整卡號。',
                local_wallet: '區域銀行帳戶與本地錢包將依所選地區與幣別於 Creem 託管結帳頁面自動顯示。',
                apple_pay: '已選 Apple Pay 快捷通道：完成安全核驗後將在託管結帳頁面直接喚起 Apple Pay 認證付款。',
                google_pay: '已選 Google Pay 快捷通道：完成安全核驗後將在託管結帳頁面直接喚起 Google Pay 付款。',
                paypal: '已選 PayPal 快捷通道：完成安全核驗後將導向支援 PayPal 之加密結帳頁面。'
            },
            submitBtn: (amt) => `完成安全核驗並繼續付款 ${amt}`,
            submitting: '正在核驗雙重身分並建立加密訂單…',
            sendOtp: '發送 6 位安全驗證碼', resendOtp: '重新發送驗證碼', resendCooldown: (s) => `重新發送 (${s}s)`,
            sendingOtp: '正在寄送…', verifyingOtp: '核驗中…', verifyOtpBtn: '核驗二次驗證碼',
            errTurnstileMissing: '請先設定 Turnstile Site Key。', errTurnstileWait: '請先完成 Cloudflare Turnstile 人機驗證。',
            errOtpNeeded: '請先完成第 2 步 6 位 OTP 二次驗證。', errSignInFirst: '請先登入您的 ATLAS 帳戶。',
            errConsent1: '請勾選服務條款、隱私權政策與禁止 NSFW 聲明。', errConsent2: '請勾選自動續訂與即時數位交付授權框。',
            errInvalidOtp: '請輸入 6 至 8 位數字驗證碼。',
            errSentEmail: (em) => `6 位驗證碼已寄至 ${em}，驗證後請再重新整理下方人機驗證。`,
            errSentPhone: (ph) => `6 位簡訊驗證碼已發送至 ${ph}，驗證後請再重新整理下方人機驗證。`,
            errOtpVerified: '二次 OTP 核驗通過！請完成下方 Turnstile 驗證後點擊付款。',
            errRedirectHost: '結帳網域未通過安全白名單校驗。', errCreateOrder: '建立訂單失敗，請稍後重試。', errSdk: 'Supabase 用戶端設定無效。',
            redirecting: '雙重安全核驗通過，正在導向安全結帳頁面…',
            orderPaidBadge: '已付款並開通', orderPaidDetail: (id, tier) => `訂單 ${id} 已完成入庫，${tier} 權益已即時開通！`,
            orderPendingBadge: '等待回調確認', orderPendingDetail: (id) => `訂單 ${id} 正在等待金流網關確認回調（約 2–10 秒）。`,
            orderFailedDetail: (id, st) => `訂單 ${id} 目前狀態：${st}。`,
            tree: [
                { title: 'AI 模型與月度算力', rows: (s) => [['月度雲端 Token 池', s.tokens], ['雲端對話次數上限', s.chats], ['最高推理深度', s.reasoning], ['Apple Silicon MLX & BYOK', '0 雲端消耗 ($0)']] },
                { title: '智慧體協同與安全工程', rows: (s) => [['自主 Agent 執行額度', s.agents], ['工程 Work / Diff 模式', s.workMode ? '已包含' : '須升級'], ['PreToolUse 脫敏與人工審批', '已內建']] },
                { title: '知識庫、OCR 與多裝置同步', rows: (s) => [['長期記憶與文件上限', s.memory], ['Vision OCR 與語音紀要', s.ocr], ['跨裝置即時增量同步', 'iOS · macOS · Web']] }
            ]
        },
        en: {
            titleTpl: (n) => `Upgrade to ATLAS ${n}`,
            planHeadingTpl: (n) => `ATLAS ${n} Plan`,
            perMonth: ' / mo', perYear: ' / yr',
            monthlyOpt: 'Monthly Billing', annualOpt: 'Annual Billing (Save ~17%)',
            personalOpt: 'Personal Account', businessOpt: 'Business / Organization',
            signedOutBadge: 'Sign In Required', signedOutDesc: 'Sign in to your ATLAS account to complete Step-Up OTP verification and checkout.',
            waitingLoginBadge: 'Awaiting Sign-In', signedInBadge: 'Signed In',
            signedInDesc: (label) => `Billing account: ${label}`, activeTierSuffix: (t) => ` · Current Tier: ${t}`,
            otpValidBadge: (m) => `Verified (~${m}m valid)`,
            otpValidDesc: 'Step-Up OTP session verified. Complete Cloudflare Turnstile below to launch encrypted checkout.',
            otpNeededBadge: '2FA Verification Required',
            otpNeededEmail: (em) => `Click below to send a 6-digit security code to ${em} (complete Turnstile first).`,
            otpNeededPhone: (ph) => `Click below to send an SMS security code to ${ph} (complete Turnstile first).`,
            turnstileMissing: 'Site Key Pending', turnstileOk: 'Turnstile Verified', turnstileWait: 'Verification Needed',
            railNotes: {
                card: 'Card details (Visa, Mastercard, American Express, Discover, UnionPay, JCB) are tokenized directly on Creem’s PCI-DSS Level 1 hosted checkout — ATLAS never stores card numbers or CVVs.',
                local_wallet: 'Regional wallets and bank rails (Alipay, WeChat Pay, UnionPay QuickPass, instant bank transfers) are presented dynamically in Creem’s hosted checkout.',
                apple_pay: 'Apple Pay Express selected: after security verification, Apple Pay sheet triggers inside our Creem hosted session.',
                google_pay: 'Google Pay Express selected: after security verification, Google Pay triggers seamlessly inside our Creem hosted session.',
                paypal: 'PayPal Express selected: complete verification below to proceed to hosted checkout with PayPal.'
            },
            submitBtn: (amt) => `Verify & Continue to Checkout · ${amt}`,
            submitting: 'Verifying identity & creating encrypted session…',
            sendOtp: 'Send 6-Digit Security Code', resendOtp: 'Resend 6-Digit Code', resendCooldown: (s) => `Resend (${s}s)`,
            sendingOtp: 'Sending…', verifyingOtp: 'Verifying…', verifyOtpBtn: 'Verify Code',
            errTurnstileMissing: 'Turnstile Site Key is not configured yet.', errTurnstileWait: 'Please complete the Cloudflare Turnstile verification first.',
            errOtpNeeded: 'Please complete Step 2 (6-digit Step-Up OTP verification) first.', errSignInFirst: 'Please sign in to your ATLAS account first.',
            errConsent1: 'Please accept the Terms of Service, Privacy Policy, and AI Acceptable Use rules.', errConsent2: 'Please authorize recurring billing & instant digital software delivery.',
            errInvalidOtp: 'Please enter the 6 to 8 digit security code.',
            errSentEmail: (em) => `6-digit security code sent to ${em}. Refresh Turnstile after verifying.`,
            errSentPhone: (ph) => `6-digit SMS code sent to ${ph}. Refresh Turnstile after verifying.`,
            errOtpVerified: 'Step-Up OTP verified! Complete Turnstile below and submit checkout.',
            errRedirectHost: 'Checkout URL domain failed security allowlist validation.', errCreateOrder: 'Failed to create checkout session. Please verify steps and retry.', errSdk: 'Supabase client is unavailable.',
            redirecting: 'Security verification complete — redirecting to encrypted checkout…',
            orderPaidBadge: 'Paid & Active', orderPaidDetail: (id, tier) => `Order ${id} confirmed via webhook signature! ${tier} entitlements are now active.`,
            orderPendingBadge: 'Awaiting Webhook', orderPendingDetail: (id) => `Order ${id} is awaiting payment webhook confirmation (usually 2–10 seconds).`,
            orderFailedDetail: (id, st) => `Order ${id} status is ${st}. You may initiate a new order below.`,
            tree: [
                { title: 'Models & Monthly Cloud Quota', rows: (s) => [['Monthly Cloud Tokens', s.tokens], ['Cloud Conversations', s.chats], ['Max Reasoning Depth', s.reasoning], ['Local Apple Silicon MLX & BYOK', '0 Cloud Quota ($0)']] },
                { title: 'Agents & Engineering Workflow', rows: (s) => [['Autonomous Agent Runs', s.agents], ['Work / Code Diff Mode', s.workMode ? 'Included' : 'Upgrade'], ['PreToolUse Redactor & Approval', 'Built-In']] },
                { title: 'Memory Vault, OCR & Sync', rows: (s) => [['Memory & Document Capacity', s.memory], ['Vision OCR & Voice Notes', s.ocr], ['Multi-Device Incremental Sync', 'iOS · macOS · Web']] }
            ]
        },
        ja: {
            titleTpl: (n) => `ATLAS ${n} へアップグレード`,
            planHeadingTpl: (n) => `ATLAS ${n} プラン`,
            perMonth: ' / 月', perYear: ' / 年',
            monthlyOpt: '月払い', annualOpt: '年払い（約17%お得）',
            personalOpt: '個人アカウント (Personal)', businessOpt: '法人アカウント (Business)',
            signedOutBadge: '未ログイン', signedOutDesc: 'お支払いの前に ATLAS アカウントへログインしてください。',
            waitingLoginBadge: 'ログイン待ち', signedInBadge: 'ログイン済み',
            signedInDesc: (label) => `お支払いアカウント：${label}`, activeTierSuffix: (t) => ` · 現在のプラン：${t}`,
            otpValidBadge: (m) => `認証済み（約 ${m} 分有効）`,
            otpValidDesc: 'OTP 二段階認証が確認されました。下の Turnstile 認証を完了して決済に進んでください。',
            otpNeededBadge: '二段階認証が必要',
            otpNeededEmail: (em) => `${em} へ 6 桁の確認コードを送信します（先に下の Turnstile 認証を完了してください）。`,
            otpNeededPhone: (ph) => `${ph} へ SMS 確認コードを送信します（先に下の Turnstile 認証を完了してください）。`,
            turnstileMissing: 'キー未設定', turnstileOk: '認証完了', turnstileWait: '人間認証待ち',
            railNotes: {
                card: 'クレジットカード情報（Visa・Mastercard・Amex・Discover・銀聯・JCB）は安全な確認完了後に Creem PCI-DSS Level 1 決済画面で入力します。',
                local_wallet: '地域ウォレットおよび銀行決済は選択した通貨に応じて Creem 決済画面に表示されます。',
                apple_pay: 'Apple Pay 選択中：本人確認の完了後、暗号化チェックアウト上で Apple Pay を呼び出します。',
                google_pay: 'Google Pay 選択中：本人確認の完了後、Google Pay での決済画面へ進みます。',
                paypal: 'PayPal 選択中：本人確認の完了後、PayPal 対応の暗号化決済画面へ移動します。'
            },
            submitBtn: (amt) => `セキュリティ確認して決済へ進む · ${amt}`,
            submitting: '認証確認・暗号化注文を作成中…',
            sendOtp: '6桁の確認コードを送信', resendOtp: 'コードを再送', resendCooldown: (s) => `再送 (${s}s)`,
            sendingOtp: '送信中…', verifyingOtp: '確認中…', verifyOtpBtn: 'コードを認証',
            errTurnstileMissing: 'Turnstile Site Key が未設定です。', errTurnstileWait: 'Cloudflare Turnstile の認証を先に完了してください。',
            errOtpNeeded: 'ステップ 02 の 6 桁 OTP 二段階認証を先に完了してください。', errSignInFirst: '先に ATLAS アカウントへログインしてください。',
            errConsent1: '利用規約・プライバシーポリシー・NSFW 禁止事項に同意してください。', errConsent2: '自動更新と即時デジタル提供に同意してください。',
            errInvalidOtp: '6〜8桁の確認コードを入力してください。',
            errSentEmail: (em) => `確認コードを ${em} へ送信しました。認証後に Turnstile を更新してください。`,
            errSentPhone: (ph) => `SMS コードを ${ph} へ送信しました。認証後に Turnstile を更新してください。`,
            errOtpVerified: 'OTP 認証が完了しました！下の Turnstile 認証後にお進みください。',
            errRedirectHost: '決済ドメインが許可リストにありません。', errCreateOrder: '注文作成に失敗しました。', errSdk: 'Supabase 設定が利用できません。',
            redirecting: 'セキュリティ確認完了。暗号化チェックアウト画面へ移動します…',
            orderPaidBadge: '決済完了・有効化済み', orderPaidDetail: (id, tier) => `注文 ${id} の決済を確認しました。${tier} が即時有効になりました！`,
            orderPendingBadge: 'Webhook 確認待ち', orderPendingDetail: (id) => `注文 ${id} の決済通知を確認しています（通常 2〜10 秒）。`,
            orderFailedDetail: (id, st) => `注文 ${id} の状態：${st}。`,
            tree: [
                { title: 'モデルと月間クラウド枠', rows: (s) => [['月間クラウドトークン', s.tokens], ['クラウド対話上限', s.chats], ['最大推論深度', s.reasoning], ['Apple Silicon MLX / BYOK', 'クラウド消費ゼロ ($0)']] },
                { title: 'エージェント・開発ワークフロー', rows: (s) => [['自律 Agent 実行回数', s.agents], ['Work / Diff エンジニアモード', s.workMode ? '利用可能' : '要アップグレード'], ['PreToolUse 機密保護・承認', '標準内蔵']] },
                { title: '記憶・OCR・マルチデバイス同期', rows: (s) => [['長期記憶・ドキュメント上限', s.memory], ['Vision OCR・音声議事録', s.ocr], ['リアルタイム差分同期', 'iOS · macOS · Web']] }
            ]
        },
        ko: {
            titleTpl: (n) => `ATLAS ${n} 요금제로 업그레이드`,
            planHeadingTpl: (n) => `ATLAS ${n} 플랜`,
            perMonth: ' / 월', perYear: ' / 년',
            monthlyOpt: '월간 결제', annualOpt: '연간 결제 (~17% 할인)',
            personalOpt: '개인 계정 (Personal)', businessOpt: '기업 계정 (Business)',
            signedOutBadge: '로그인 필요', signedOutDesc: '결제 전 2단계 보안 인증을 진행하려면 먼저 로그인하세요.',
            waitingLoginBadge: '로그인 대기', signedInBadge: '로그인됨',
            signedInDesc: (label) => `결제 계정: ${label}`, activeTierSuffix: (t) => ` · 현재 등급: ${t}`,
            otpValidBadge: (m) => `인증됨 (약 ${m}분 유효)`,
            otpValidDesc: '2단계 OTP 보안 인증이 확인되었습니다. 아래 Turnstile 인증 후 결제를 진행하세요.',
            otpNeededBadge: '2단계 인증 필요',
            otpNeededEmail: (em) => `${em} 주소로 6자리 보안 코드를 전송합니다 (먼저 아래 Turnstile 인증을 완료하세요).`,
            otpNeededPhone: (ph) => `${ph} 번호로 SMS 보안 코드를 전송합니다 (먼저 아래 Turnstile 인증을 완료하세요).`,
            turnstileMissing: '키 설정 필요', turnstileOk: '보안 인증 통과', turnstileWait: '보안 확인 대기',
            railNotes: {
                card: '카드 정보(Visa, Mastercard, Amex, Discover, 은련 UnionPay, JCB)는 보안 확인 후 Creem PCI-DSS Level 1 결제창에서 안전하게 입력됩니다.',
                local_wallet: '지역 간편결제 및 계좌 이체(Alipay, WeChat Pay, 은련 등)는 선택한 통화와 국가에 맞춰 Creem 결제창에서 제공됩니다.',
                apple_pay: 'Apple Pay 선택됨: 아래 보안 확인을 마치면 호스팅 결제창에서 Apple Pay 인증이 즉시 실행됩니다.',
                google_pay: 'Google Pay 선택됨: 보안 확인을 마치면 Google Pay 간편결제가 실행됩니다.',
                paypal: 'PayPal 선택됨: 아래 보안 확인을 마치면 PayPal 결제가 가능한 보안 페이지로 이동합니다.'
            },
            submitBtn: (amt) => `보안 인증 완료 및 결제 계속하기 · ${amt}`,
            submitting: '이중 보안 확인 및 암호화 주문 생성 중…',
            sendOtp: '6자리 보안 코드 받기', resendOtp: '코드 다시 받기', resendCooldown: (s) => `재전송 (${s}s)`,
            sendingOtp: '전송 중…', verifyingOtp: '확인 중…', verifyOtpBtn: '코드 확인',
            errTurnstileMissing: 'Turnstile Site Key가 설정되지 않았습니다.', errTurnstileWait: '먼저 아래 Cloudflare Turnstile 보안 확인을 완료하세요.',
            errOtpNeeded: '2단계 6자리 OTP 보안 인증을 먼저 완료해 주세요.', errSignInFirst: '먼저 ATLAS 계정에 로그인해 주세요.',
            errConsent1: '이용약관, 개인정보 처리방침 및 NSFW 금지 규정에 동의해 주세요.', errConsent2: '정기 자동 갱신 및 디지털 소프트웨어 즉시 제공에 동의해 주세요.',
            errInvalidOtp: '6~8자리 숫자 인증 코드를 입력하세요.',
            errSentEmail: (em) => `6자리 코드가 ${em}(으)로 발송되었습니다. 확인 후 아래 보안 검증을 다시 눌러주세요.`,
            errSentPhone: (ph) => `6자리 SMS 코드가 ${ph}(으)로 발송되었습니다.`,
            errOtpVerified: '2단계 OTP 확인 완료! 아래 Turnstile 인증을 완료한 뒤 결제 버튼을 누르세요.',
            errRedirectHost: '결제 호스트가 보안 허용 목록에 없습니다.', errCreateOrder: '주문 생성에 실패했습니다.', errSdk: 'Supabase 설정을 사용할 수 없습니다.',
            redirecting: '보안 확인이 모두 완료되었습니다. 암호화 결제 페이지로 이동합니다…',
            orderPaidBadge: '결제 완료 및 활성화', orderPaidDetail: (id, tier) => `주문 ${id} 결제가 승인되어 ${tier} 권한이 즉시 활성화되었습니다!`,
            orderPendingBadge: 'Webhook 확인 중', orderPendingDetail: (id) => `주문 ${id} 결제 승인 신호를 확인하는 중입니다 (약 2~10초 소요).`,
            orderFailedDetail: (id, st) => `주문 ${id} 상태: ${st}.`,
            tree: [
                { title: 'AI 모델 및 월간 클라우드 할당량', rows: (s) => [['월간 클라우드 토큰', s.tokens], ['클라우드 대화 한도', s.chats], ['최대 추론 깊이', s.reasoning], ['Apple Silicon MLX & BYOK', '클라우드 차감 0 ($0)']] },
                { title: '에이전트 협업 및 엔지니어링', rows: (s) => [['자율 에이전트 월간 실행', s.agents], ['Work / 코드 Diff 모드', s.workMode ? '포함됨' : '업그레이드 필요'], ['PreToolUse 키 보호 & 승인', '기본 내장']] },
                { title: '장기 기억 · OCR · 다중 기기 동기화', rows: (s) => [['장기 기억 & 문서 한도', s.memory], ['Vision OCR & 음성 회의록', s.ocr], ['실시간 증분 동기화', 'iOS · macOS · Web']] }
            ]
        }
    };

    const t = COPY[locale] || COPY.en;
    const COUNTRY_CURRENCY = {
        CN: 'cny', HK: 'hkd', TW: 'twd', US: 'usd', CA: 'usd', SG: 'usd', AU: 'usd',
        JP: 'jpy', KR: 'krw', GB: 'gbp', DE: 'eur'
    };
    const LOCALE_DEFAULT_COUNTRY = {
        'zh-cn': 'CN', 'zh-hk': 'HK', 'zh-tw': 'TW', ja: 'JP', ko: 'KR', en: 'US'
    };

    const $ = (id) => document.getElementById(id);
    const tierSelect = $('planTierSelect');
    const billingSelect = $('billingCycleSelect');
    const currencySelect = $('currencySelect');
    const providerSelect = $('providerSelect');
    const billingCountry = $('billingCountry');
    const billingEmail = $('billingEmail');
    const summaryHeading = $('summaryPlanHeading');
    const summaryPriceTag = $('summaryPriceTag');
    const summaryFxMeta = $('summaryFxMeta');
    const summaryFeatureTree = $('summaryFeatureTree');
    const summaryDisplayAmount = $('summaryDisplayAmount');
    const summarySettleAmount = $('summarySettleAmount');
    const summaryDueToday = $('summaryDueToday');
    const checkoutTitle = $('checkoutTitle');
    const providerBadge = $('providerBadge');
    const statusBox = $('checkoutStatus');
    const paymentRailNote = $('paymentRailNote');

    const step1Badge = $('step1Badge');
    const step1Desc = $('step1Desc');
    const step1Actions = $('step1Actions');
    const loginLink = $('loginLink');
    const signupLink = $('signupLink');
    const step2Badge = $('step2Badge');
    const step2Desc = $('step2Desc');
    const step2FormBox = $('step2FormBox');
    const sendStepUpOtpBtn = $('sendStepUpOtpBtn');
    const stepUpVerifyGroup = $('stepUpVerifyGroup');
    const stepUpOtpInput = $('stepUpOtpInput');
    const verifyStepUpOtpBtn = $('verifyStepUpOtpBtn');
    const step3Badge = $('step3Badge');
    const turnstileContainer = $('checkoutTurnstileSlot');
    const consentCheckbox = $('billingConsentCheckbox');
    const autoRenewCheckbox = $('autoRenewConsentCheckbox');
    const submitCheckoutBtn = $('submitCheckoutBtn');
    const orderReturnPanel = $('orderReturnPanel');
    const orderStatusBadge = $('orderStatusBadge');
    const orderStatusDetail = $('orderStatusDetail');
    const refreshOrderStatusBtn = $('refreshOrderStatusBtn');

    let supabaseClient = null;
    let currentSession = null;
    let resendTimer = null;
    let resendCooldown = 0;
    let selectedExpressMethod = null;

    function esc(v) {
        return String(v == null ? '' : v).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    }

    function showStatus(msg, state = 'info') {
        if (!statusBox) return;
        statusBox.textContent = msg;
        statusBox.dataset.state = state;
    }

    function setBusy(btn, busy, label) {
        if (!btn) return;
        btn.disabled = busy;
        btn.classList.toggle('loading', busy);
        if (label) btn.textContent = label;
    }

    function decodeJwtPayload(token) {
        try {
            const parts = String(token || '').split('.');
            if (parts.length !== 3) return null;
            const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            const padded = b64 + '==='.slice((b64.length + 3) % 4);
            return JSON.parse(atob(padded));
        } catch (_) {
            return null;
        }
    }

    function getStepUpOtpRemainingSeconds(session) {
        const token = session?.access_token;
        if (!token) return 0;
        const claims = decodeJwtPayload(token);
        const amr = Array.isArray(claims?.amr) ? claims.amr : [];
        const now = Math.floor(Date.now() / 1000);
        let latestOtpTs = 0;
        for (const entry of amr) {
            const method = String(entry?.method || '').toLowerCase();
            if ((method === 'otp' || method === 'sms') && Number.isFinite(Number(entry?.timestamp))) {
                latestOtpTs = Math.max(latestOtpTs, Number(entry.timestamp));
            }
        }
        if (!latestOtpTs) return 0;
        return Math.max(0, STEP_UP_MAX_AGE_SECONDS - (now - latestOtpTs));
    }

    function getSelectedPlanState() {
        const tier = CATALOG[tierSelect?.value] ? tierSelect.value : 'pro';
        const billing = billingSelect?.value === 'annual' ? 'annual' : 'monthly';
        const displayCurrency = fxApi
            ? fxApi.normalizeCurrency(currencySelect?.value)
            : (currencySelect?.value === 'cny' ? 'cny' : 'usd');
        const settleCurrency = displayCurrency === 'cny' ? 'cny' : 'usd';
        const provider = providerSelect?.value === 'lemonsqueezy' ? 'lemonsqueezy' : 'creem';
        return { tier, billing, displayCurrency, currency: settleCurrency, provider };
    }

    const STATIC_CO = {
        'zh-hk': {
            docTitle: '安全訂閱結帳 - ATLAS',
            backToPricing: '← 返回訂閱方案對比',
            tlsChip: '🔒 TLS 1.3 · 2FA OTP · Turnstile 加密結帳',
            orderReturnTitle: '付款結果核驗',
            refreshOrderBtn: '重新整理訂單狀態',
            enterWorkspaceBtn: '進入工作台',
            secureBilling: '安全計費',
            checkoutSubtitle: '100% 數碼軟件即時開通 · 端側 Apple Silicon MLX 與 BYOK 自備金鑰消耗 0 雲端額度',
            gpayPrefix: '使用', gpaySuffix: '付款', orDivider: '或',
            cardTitle: '銀行卡 / 國際信用卡與扣賬卡',
            cardSub: 'Visa · Mastercard · Amex · 銀聯卡 · JCB',
            localTitle: '區域銀行帳戶與本地即時錢包',
            localSub: '銀聯雲閃付 · Alipay / WeChat Pay · Instant Bank',
            billingAddressTitle: '賬單地址與稅務資訊',
            firstNameLabel: '名字', lastNameLabel: '姓氏', countryLabel: '國家/地區',
            receiptEmailLabel: '賬單與收據電郵', address1Label: '地址第 1 行', address2Label: '地址第 2 行（可選）',
            cityLabel: '城市', stateLabel: '州 / 省 / 地區', postalLabel: '郵政編碼',
            orgLabel: '組織名稱（可選）', accountTypeLabel: '帳戶類型', taxIdLabel: '增值稅 / 消費稅號（可選）',
            securityDockTitle: '購買前即時帳戶與風控核驗（防盜刷保護）',
            step1Title: '01 · 登入 ATLAS 帳戶', signInBtn: '立即登入', signUpBtn: '註冊帳戶',
            step2Title: '02 · 6 位電郵/短訊二次安全驗證 (Step-Up OTP)',
            step3Title: '03 · Cloudflare Turnstile 人機校驗',
            orderSummaryHeading: '訂單摘要', tierLabel: '訂閱等級', cycleLabel: '計費週期',
            currencyLabel: '貨幣與即時匯率', providerLabel: '結算通道',
            includedTitle: '包含的功能與算力配額', includedSub: '點擊模組即可展開或摺疊配額明細',
            subtotalLabel: '所選方案展示估值', settleLineLabel: '網關實際授權結算', dueTodayLabel: '本次核驗待付',
            guarantee1: '⚡ 100% 數碼軟件即時交付 — 付款後秒級同步至 Web / macOS / iOS',
            guarantee2: '🛡️ 14 日退款保障 · 支援於下個週期前隨時一鍵取消續訂',
            guarantee3: '🔒 本地 Apple Silicon MLX 與 BYOK API 金鑰永久消耗 0 雲端配額',
            consent1Html: '我已閱讀並同意 <a href="terms-hk.html">服務條款</a> 與 <a href="privacy-policy-hk.html">私隱政策</a>（含 14 日退款政策及禁止生成 NSFW / 違法 AI 內容規定）。',
            consent2Text: '我授權按所選週期（按月或按年）自動續訂收費，直至我在下次賬單日前隨時取消；了解本產品為 100% 數碼軟件即時交付。',
            phFirst: '名字', phLast: '姓氏', phEmail: 'you@company.com', phAddr1: '街道門牌號', phAddr2: '大廈、樓層或單位',
            phCity: '城市', phState: '地區', phPostal: '郵編', phOrg: '公司或工作室名稱', phTax: 'VAT / BR / 稅號', phOtp: '輸入 6 位安全驗證碼'
        },
        'zh-tw': {
            docTitle: '安全訂閱結帳 - ATLAS',
            backToPricing: '← 返回訂閱方案對比',
            tlsChip: '🔒 TLS 1.3 · 2FA OTP · Turnstile 加密結帳',
            orderReturnTitle: '付款結果核驗',
            refreshOrderBtn: '重新整理訂單狀態',
            enterWorkspaceBtn: '進入工作台',
            secureBilling: '安全計費',
            checkoutSubtitle: '100% 數位軟體即時開通 · 端側 Apple Silicon MLX 與 BYOK 自備金鑰消耗 0 雲端額度',
            gpayPrefix: '使用', gpaySuffix: '付款', orDivider: '或',
            cardTitle: '銀行卡 / 國際信用卡與金融卡',
            cardSub: 'Visa · Mastercard · Amex · 銀聯卡 · JCB',
            localTitle: '區域銀行帳戶與本地即時錢包',
            localSub: '銀聯雲閃付 · Alipay / WeChat Pay · Instant Bank',
            billingAddressTitle: '帳單地址與稅務資訊',
            firstNameLabel: '名字', lastNameLabel: '姓氏', countryLabel: '國家/地區',
            receiptEmailLabel: '帳單與發票電子郵件', address1Label: '地址第 1 行', address2Label: '地址第 2 行（可選）',
            cityLabel: '城市', stateLabel: '縣 / 市 / 省', postalLabel: '郵遞區號',
            orgLabel: '組織名稱（可選）', accountTypeLabel: '帳戶類型', taxIdLabel: '統一編號 / 稅號（可選）',
            securityDockTitle: '購買前即時帳戶與風控核驗（防盜刷保護）',
            step1Title: '01 · 登入 ATLAS 帳戶', signInBtn: '立即登入', signUpBtn: '註冊帳戶',
            step2Title: '02 · 6 位信箱/簡訊二次安全驗證 (Step-Up OTP)',
            step3Title: '03 · Cloudflare Turnstile 人機驗證',
            orderSummaryHeading: '訂單摘要', tierLabel: '訂閱等級', cycleLabel: '計費週期',
            currencyLabel: '幣別與即時匯率', providerLabel: '結算通道',
            includedTitle: '包含的功能與算力配額', includedSub: '點擊模組即可展開或收合配額明細',
            subtotalLabel: '所選方案展示估值', settleLineLabel: '金流實際授權結算', dueTodayLabel: '本次核驗待付',
            guarantee1: '⚡ 100% 數位軟體即時交付 — 付款後秒級同步至 Web / macOS / iOS',
            guarantee2: '🛡️ 14 日退款保障 · 支援於下期扣款前隨時取消續訂',
            guarantee3: '🔒 本機 Apple Silicon MLX 與 BYOK API 金鑰永久消耗 0 雲端配額',
            consent1Html: '我已閱讀並同意 <a href="terms-tw.html">服務條款</a> 與 <a href="privacy-policy-tw.html">隱私權政策</a>（含 14 日主動退款保障及禁止生成 NSFW / 違法 AI 內容規定）。',
            consent2Text: '我授權依所選週期（按月或按年）自動續訂扣款，直至我在下次帳單日前隨時取消；了解本產品為 100% 數位軟體即時交付。',
            phFirst: '名字', phLast: '姓氏', phEmail: 'you@company.com', phAddr1: '街道門牌號碼', phAddr2: '樓層、室別或園區',
            phCity: '城市', phState: '縣市', phPostal: '郵遞區號', phOrg: '公司或工作室名稱', phTax: '統一編號 / VAT 稅號', phOtp: '輸入 6 位安全驗證碼'
        },
        en: {
            docTitle: 'Secure Checkout - ATLAS',
            backToPricing: '← Back to Pricing & Quotas',
            tlsChip: '🔒 TLS 1.3 · 2FA OTP · Turnstile Verified',
            orderReturnTitle: 'Payment Verification Status',
            refreshOrderBtn: 'Refresh Order Status',
            enterWorkspaceBtn: 'Enter Workspace',
            secureBilling: 'Encrypted Billing',
            checkoutSubtitle: '100% digital SaaS activated immediately · Local Apple Silicon MLX & BYOK keys consume zero cloud quota',
            gpayPrefix: 'Pay with', gpaySuffix: '', orDivider: 'Or',
            cardTitle: 'Card · Credit & Debit Cards',
            cardSub: 'Visa · Mastercard · Amex · UnionPay · JCB',
            localTitle: 'Regional Bank & Instant Local Wallets',
            localSub: 'Alipay · WeChat Pay · UnionPay QuickPass · Instant Bank',
            billingAddressTitle: 'Billing Address & Tax Details',
            firstNameLabel: 'First Name', lastNameLabel: 'Last Name', countryLabel: 'Country / Region',
            receiptEmailLabel: 'Billing Receipt Email', address1Label: 'Address Line 1', address2Label: 'Address Line 2 (Optional)',
            cityLabel: 'City', stateLabel: 'State / Province', postalLabel: 'Postal Code',
            orgLabel: 'Organization Name (Optional)', accountTypeLabel: 'Account Type', taxIdLabel: 'VAT / GST Tax ID (Optional)',
            securityDockTitle: 'Pre-Purchase Security Verification (Fraud Protection)',
            step1Title: '01 · Sign In to ATLAS Account', signInBtn: 'Sign In', signUpBtn: 'Create Account',
            step2Title: '02 · 6-Digit Step-Up Security Code (OTP)',
            step3Title: '03 · Cloudflare Turnstile Verification',
            orderSummaryHeading: 'Order Summary', tierLabel: 'Plan Tier', cycleLabel: 'Billing Cycle',
            currencyLabel: 'Display Currency & Live FX', providerLabel: 'Checkout Gateway',
            includedTitle: 'Included Features & Quotas', includedSub: 'Expand modules below to inspect monthly allocations',
            subtotalLabel: 'Display Equivalent', settleLineLabel: 'Gateway Settlement', dueTodayLabel: 'Due Today',
            guarantee1: '⚡ Instant 100% digital software delivery across Web, macOS, and iOS',
            guarantee2: '🛡️ 14-day refund policy · Cancel auto-renewal anytime before next billing date',
            guarantee3: '🔒 On-device Apple Silicon MLX & personal BYOK keys consume zero cloud quota',
            consent1Html: 'I agree to the <a href="terms-en.html">Terms of Service</a> and <a href="privacy-policy-en.html">Privacy Policy</a> (including the 14-day refund policy &amp; zero-tolerance prohibition on NSFW / illegal AI content).',
            consent2Text: 'I authorize recurring charges at the selected interval (monthly or annually) until I cancel before the next renewal; I acknowledge instant digital software delivery.',
            phFirst: 'First name', phLast: 'Last name', phEmail: 'you@company.com', phAddr1: 'Street address', phAddr2: 'Apt, suite, floor',
            phCity: 'City', phState: 'State / Region', phPostal: 'Postal code', phOrg: 'Company or team name', phTax: 'VAT / GST / Tax ID', phOtp: '6-digit verification code'
        },
        ja: {
            docTitle: 'セキュアチェックアウト - ATLAS',
            backToPricing: '← 料金プラン一覧に戻る',
            tlsChip: '🔒 TLS 1.3 · 2FA OTP · Turnstile 暗号化決済',
            orderReturnTitle: 'お支払い結果の確認',
            refreshOrderBtn: 'ステータスを更新',
            enterWorkspaceBtn: 'ワークスペースへ',
            secureBilling: '安全な請求処理',
            checkoutSubtitle: '100% デジタル提供（決済後即時有効化）· Apple Silicon ローカル推論と BYOK はクラウド枠を消費しません',
            gpayPrefix: '', gpaySuffix: 'で支払う', orDivider: 'または',
            cardTitle: 'クレジットカード / デビットカード',
            cardSub: 'Visa · Mastercard · Amex · 銀聯 (UnionPay) · JCB',
            localTitle: '地域銀行口座・オンラインウォレット',
            localSub: 'Alipay · WeChat Pay · 銀聯モバイル · 銀行決済',
            billingAddressTitle: 'ご請求先住所・税務情報',
            firstNameLabel: '名 (First Name)', lastNameLabel: '姓 (Last Name)', countryLabel: '国・地域',
            receiptEmailLabel: '領収書送付先メール', address1Label: '住所 1行目', address2Label: '建物名・部屋番号（任意）',
            cityLabel: '市区町村', stateLabel: '都道府県', postalLabel: '郵便番号',
            orgLabel: '組織名（任意）', accountTypeLabel: 'アカウント種別', taxIdLabel: '適格請求書 / VAT 番号（任意）',
            securityDockTitle: '決済前リアルタイムセキュリティ認証（不正防止）',
            step1Title: '01 · ATLAS アカウントにログイン', signInBtn: 'ログイン', signUpBtn: '新規登録',
            step2Title: '02 · 6桁セキュリティコード確認 (Step-Up OTP)',
            step3Title: '03 · Cloudflare Turnstile 人間認証',
            orderSummaryHeading: 'ご注文内容', tierLabel: 'プラン', cycleLabel: 'お支払い周期',
            currencyLabel: '通貨・リアルタイム為替', providerLabel: '決済ゲートウェイ',
            includedTitle: '含まれる機能とクォータ', includedSub: '項目をクリックして月間割り当てを確認できます',
            subtotalLabel: '現地通貨換算目安', settleLineLabel: '決済ゲートウェイ請求', dueTodayLabel: '本日のお支払い目安',
            guarantee1: '⚡ デジタルサービス即時提供 — Web / macOS / iOS へ即座に反映',
            guarantee2: '🛡️ 14日間返金保証 · 次回更新日の前までいつでも解約可能',
            guarantee3: '🔒 Apple Silicon MLX 端末推論および BYOK キーはクラウド枠消費ゼロ',
            consent1Html: '<a href="terms-ja.html">利用規約・特定商取引法表記</a> および <a href="privacy-policy-ja.html">プライバシーポリシー</a>（14日間返金制度・NSFW/違法AI生成禁止を含む）に同意します。',
            consent2Text: '選択した周期（月払いまたは年払い）での自動更新課金および即時デジタル提供に同意します（いつでも解約可能）。',
            phFirst: '太郎', phLast: '山田', phEmail: 'you@company.jp', phAddr1: '番地・町名', phAddr2: 'ビル名・号室',
            phCity: '市区町村', phState: '東京都', phPostal: '100-0001', phOrg: '会社名・団体名', phTax: '登録番号 (任意)', phOtp: '6桁の確認コード'
        },
        ko: {
            docTitle: '보안 결제 체크아웃 - ATLAS',
            backToPricing: '← 요금제 비교로 돌아가기',
            tlsChip: '🔒 TLS 1.3 · 2FA OTP · Turnstile 암호화 결제',
            orderReturnTitle: '결제 결과 확인',
            refreshOrderBtn: '주문 상태 새로고침',
            enterWorkspaceBtn: '워크스페이스 열기',
            secureBilling: '보안 결제',
            checkoutSubtitle: '100% 디지털 소프트웨어 즉시 활성화 · Apple Silicon 로컬 및 BYOK 키는 클라우드 할당량을 소모하지 않습니다',
            gpayPrefix: '', gpaySuffix: '로 간편 결제', orDivider: '또는',
            cardTitle: '신용 / 체크카드',
            cardSub: 'Visa · Mastercard · Amex · 은련 (UnionPay) · JCB',
            localTitle: '지역 간편결제 및 계좌 이체',
            localSub: 'Alipay · WeChat Pay · 은련 퀵패스 · 즉시 계좌이체',
            billingAddressTitle: '청구 주소 및 세금 정보',
            firstNameLabel: '이름 (First Name)', lastNameLabel: '성 (Last Name)', countryLabel: '국가 / 지역',
            receiptEmailLabel: '영수증 수신 이메일', address1Label: '주소 1', address2Label: '상세 주소 (선택)',
            cityLabel: '도시', stateLabel: '시 / 도', postalLabel: '우편번호',
            orgLabel: '조직 / 회사명 (선택)', accountTypeLabel: '계정 유형', taxIdLabel: '사업자 / VAT 번호 (선택)',
            securityDockTitle: '결제 전 실시간 보안 및 본인 확인',
            step1Title: '01 · ATLAS 계정 로그인', signInBtn: '로그인', signUpBtn: '회원가입',
            step2Title: '02 · 6자리 보안 코드 2차 인증 (Step-Up OTP)',
            step3Title: '03 · Cloudflare Turnstile 보안 확인',
            orderSummaryHeading: '주문 요약', tierLabel: '구독 플랜', cycleLabel: '결제 주기',
            currencyLabel: '통화 및 실시간 환율', providerLabel: '결제 게이트웨이',
            includedTitle: '포함된 기능 및 할당량', includedSub: '항목을 클릭해 월간 할당 세부 내역을 확인하세요',
            subtotalLabel: '원화 등 환산 예상가', settleLineLabel: '게이트웨이 청구 통화', dueTodayLabel: '예상 결제 금액',
            guarantee1: '⚡ 100% 디지털 즉시 제공 — 결제 직후 Web / macOS / iOS에 동기화',
            guarantee2: '🛡️ 14일 전액 환불 보장 · 다음 갱신일 전 언제든 간편 해지 가능',
            guarantee3: '🔒 온디바이스 Apple Silicon MLX 및 BYOK 키는 클라우드 토큰 차감 0',
            consent1Html: '<a href="terms-ko.html">이용약관</a> 및 <a href="privacy-policy-ko.html">개인정보 처리방침</a>(14일 환불 정책 및 NSFW/불법 AI 콘텐츠 생성 금지 포함)에 동의합니다.',
            consent2Text: '선택한 주기(월간 또는 연간)에 따른 정기 자동 결제 및 디지털 소프트웨어 즉시 제공에 동의합니다.',
            phFirst: '길동', phLast: '홍', phEmail: 'you@company.kr', phAddr1: '도로명 주소', phAddr2: '동/호수',
            phCity: '서울', phState: '서울특별시', phPostal: '06000', phOrg: '회사 또는 팀 이름', phTax: '사업자등록번호 (선택)', phOtp: '6자리 인증 코드',
            providerCreem: 'Creem (Apple Pay / 카드 / 은련)', providerLemon: 'Lemon Squeezy (글로벌 카드)',
            checkingStatus: '확인 중…', verifyingSess: '현재 로그인 상태를 확인하는 중…', loadingCheck: '불러오는 중…',
            orderCheckDetail: '결제 상태와 구독 활성화를 확인하는 중입니다…',
            countries: { CN: '중국 본토 (China Mainland)', HK: '홍콩 (Hong Kong SAR)', TW: '대만 (Taiwan)', US: '미국 (United States)', JP: '일본 (Japan)', KR: '대한민국 (South Korea)', GB: '영국 (United Kingdom)', DE: '독일 (Germany)', SG: '싱가포르 (Singapore)', AU: '호주 (Australia)', CA: '캐나다 (Canada)' }
        }
    };

    Object.assign(STATIC_CO['zh-hk'], {
        providerCreem: 'Creem (Apple Pay / 銀行卡 / 銀聯)', providerLemon: 'Lemon Squeezy (全球信用卡)',
        checkingStatus: '檢查中…', verifyingSess: '正在確認你目前的登入狀態…', loadingCheck: '載入中…',
        orderCheckDetail: '正在確認訂單付款狀態與權限啟用進度…',
        countries: { CN: '中國大陸 (China Mainland)', HK: '中國香港 (Hong Kong SAR)', TW: '中國台灣 (Taiwan)', US: '美國 (United States)', JP: '日本 (Japan)', KR: '南韓 (South Korea)', GB: '英國 (United Kingdom)', DE: '德國 (Germany)', SG: '新加坡 (Singapore)', AU: '澳洲 (Australia)', CA: '加拿大 (Canada)' }
    });
    Object.assign(STATIC_CO['zh-tw'], {
        providerCreem: 'Creem (Apple Pay / 信用卡 / 銀聯)', providerLemon: 'Lemon Squeezy (全球信用卡)',
        checkingStatus: '檢查中…', verifyingSess: '正在確認您目前的登入狀態…', loadingCheck: '載入中…',
        orderCheckDetail: '正在確認訂單付款狀態與權限開通進度…',
        countries: { CN: '中國大陸 (China Mainland)', HK: '中國香港 (Hong Kong SAR)', TW: '中國台灣 (Taiwan)', US: '美國 (United States)', JP: '日本 (Japan)', KR: '南韓 (South Korea)', GB: '英國 (United Kingdom)', DE: '德國 (Germany)', SG: '新加坡 (Singapore)', AU: '澳洲 (Australia)', CA: '加拿大 (Canada)' }
    });
    Object.assign(STATIC_CO.en, {
        providerCreem: 'Creem (Apple Pay / Card / UnionPay)', providerLemon: 'Lemon Squeezy (Global Card)',
        checkingStatus: 'Checking…', verifyingSess: 'Checking your sign-in session…', loadingCheck: 'Loading…',
        orderCheckDetail: 'Verifying order payment status and entitlement activation…',
        countries: { CN: 'China Mainland', HK: 'Hong Kong SAR', TW: 'Taiwan', US: 'United States', JP: 'Japan', KR: 'South Korea', GB: 'United Kingdom', DE: 'Germany', SG: 'Singapore', AU: 'Australia', CA: 'Canada' }
    });
    Object.assign(STATIC_CO.ja, {
        providerCreem: 'Creem (Apple Pay / カード / 銀聯)', providerLemon: 'Lemon Squeezy (グローバルカード)',
        checkingStatus: '確認中…', verifyingSess: '現在のログイン状態を確認しています…', loadingCheck: '読込中…',
        orderCheckDetail: '注文の決済状況とプラン有効化を確認中…',
        countries: { CN: '中国本土 (China Mainland)', HK: '香港 (Hong Kong SAR)', TW: '台湾 (Taiwan)', US: 'アメリカ (United States)', JP: '日本 (Japan)', KR: '大韓民国 (South Korea)', GB: 'イギリス (United Kingdom)', DE: 'ドイツ (Germany)', SG: 'シンガポール (Singapore)', AU: 'オーストラリア (Australia)', CA: 'カナダ (Canada)' }
    });

    function applyLocaleLabels() {
        const sc = STATIC_CO[locale];
        if (sc) {
            if (sc.docTitle) document.title = sc.docTitle;
            document.querySelectorAll('[data-co]').forEach((el) => {
                const k = el.getAttribute('data-co');
                if (k && Object.prototype.hasOwnProperty.call(sc, k)) {
                    el.textContent = sc[k];
                }
            });
            const c1 = $('consentTermsText');
            const c2 = $('consentAutoRenewText');
            if (c1 && sc.consent1Html) c1.innerHTML = sc.consent1Html;
            if (c2 && sc.consent2Text) c2.textContent = sc.consent2Text;
            const phMap = [
                ['billingFirstName', sc.phFirst], ['billingLastName', sc.phLast],
                ['billingEmail', sc.phEmail], ['billingAddress1', sc.phAddr1],
                ['billingAddress2', sc.phAddr2], ['billingCity', sc.phCity],
                ['billingState', sc.phState], ['billingPostal', sc.phPostal],
                ['billingOrg', sc.phOrg], ['billingTaxId', sc.phTax],
                ['stepUpOtpInput', sc.phOtp]
            ];
            phMap.forEach(([id, txt]) => {
                const inp = $(id);
                if (inp && txt) inp.setAttribute('placeholder', txt);
            });
            if (providerSelect) {
                const pCreem = providerSelect.querySelector('option[value="creem"]');
                const pLs = providerSelect.querySelector('option[value="lemonsqueezy"]');
                if (pCreem && sc.providerCreem) pCreem.textContent = sc.providerCreem;
                if (pLs && sc.providerLemon) pLs.textContent = sc.providerLemon;
            }
            if (billingCountry && sc.countries) {
                Object.entries(sc.countries).forEach(([code, label]) => {
                    const opt = billingCountry.querySelector(`option[value="${code}"]`);
                    if (opt) opt.textContent = label;
                });
            }
            if (step1Badge && sc.checkingStatus) step1Badge.textContent = sc.checkingStatus;
            if (step1Desc && sc.verifyingSess) step1Desc.textContent = sc.verifyingSess;
            if (step2Badge) step2Badge.textContent = t.waitingLoginBadge;
            if (step2Desc) step2Desc.textContent = t.signedOutDesc;
            if (step3Badge && sc.loadingCheck) step3Badge.textContent = sc.loadingCheck;
            if (orderStatusBadge && sc.checkingStatus) orderStatusBadge.textContent = sc.checkingStatus;
            if (orderStatusDetail && sc.orderCheckDetail) orderStatusDetail.textContent = sc.orderCheckDetail;
        }
        if (paymentRailNote) paymentRailNote.textContent = t.railNotes.card;
        if (billingSelect) {
            const mOpt = billingSelect.querySelector('option[value="monthly"]');
            const aOpt = billingSelect.querySelector('option[value="annual"]');
            if (mOpt) mOpt.textContent = t.monthlyOpt;
            if (aOpt) aOpt.textContent = t.annualOpt;
        }
        const acctType = $('billingAccountType');
        if (acctType) {
            const pOpt = acctType.querySelector('option[value="personal"]');
            const bOpt = acctType.querySelector('option[value="business"]');
            if (pOpt) pOpt.textContent = t.personalOpt;
            if (bOpt) bOpt.textContent = t.businessOpt;
        }
        if (sendStepUpOtpBtn) sendStepUpOtpBtn.textContent = t.sendOtp;
        if (verifyStepUpOtpBtn) verifyStepUpOtpBtn.textContent = t.verifyOtpBtn;

        const shell = window.ATLAS?.Shell;
        if (shell && typeof shell.localizePageLinks === 'function') {
            shell.localizePageLinks(document);
        }
    }

    function renderFeatureTree(spec) {
        if (!summaryFeatureTree) return;
        const localizedSpec = {
            ...spec,
            tokens: (window.ATLAS_I18N?.t ? window.ATLAS_I18N.t(spec.tokens) : spec.tokens),
            chats: spec.chats,
            agents: spec.agents,
            reasoning: spec.reasoning,
            memory: spec.memory,
            ocr: spec.ocr
        };
        summaryFeatureTree.innerHTML = t.tree.map((group, idx) => {
            const rowsHtml = group.rows(localizedSpec).map(([k, v]) => `
                <div class="co-tree-row">
                    <span class="co-tree-label">${esc(k)}</span>
                    <span class="co-tree-value">${esc(v)}</span>
                </div>
            `).join('');
            return `
                <div class="co-tree-group" data-collapsed="${idx > 1 ? 'true' : 'false'}">
                    <button type="button" class="co-tree-trigger" aria-expanded="${idx > 1 ? 'false' : 'true'}">
                        <span class="co-tree-trigger-left"><span class="co-check-icon">✓</span><span>${esc(group.title)}</span></span>
                        <span aria-hidden="true">${idx > 1 ? '▾' : '▴'}</span>
                    </button>
                    <div class="co-tree-items">${rowsHtml}</div>
                </div>
            `;
        }).join('');

        summaryFeatureTree.querySelectorAll('.co-tree-trigger').forEach((btn) => {
            btn.addEventListener('click', () => {
                const group = btn.closest('.co-tree-group');
                if (!group) return;
                const next = group.getAttribute('data-collapsed') !== 'true';
                group.setAttribute('data-collapsed', String(next));
                btn.setAttribute('aria-expanded', String(!next));
                const arrow = btn.querySelector('span[aria-hidden="true"]');
                if (arrow) arrow.textContent = next ? '▾' : '▴';
            });
        });
    }

    function updateSummary() {
        const { tier, billing, displayCurrency, currency, provider } = getSelectedPlanState();
        const spec = CATALOG[tier];
        const suffix = billing === 'annual' ? t.perYear : t.perMonth;

        let displayFormatted = currency === 'cny' ? (billing === 'annual' ? '¥798' : '¥79') : (billing === 'annual' ? '$119.99' : '$11.99');
        let settleFormatted = displayFormatted;
        let fxLine = '';
        if (fxApi) {
            const fx = fxApi.convertPlan(tier, billing, displayCurrency);
            displayFormatted = fx.formatted;
            settleFormatted = `${fx.settlementFormatted} ${fx.settlementCurrency.toUpperCase()}`;
            fxLine = fxApi.formatRateLine(displayCurrency, locale);
        } else {
            settleFormatted = `${displayFormatted} ${currency.toUpperCase()}`;
        }

        if (checkoutTitle) checkoutTitle.textContent = t.titleTpl(spec.name);
        if (summaryHeading) summaryHeading.textContent = t.planHeadingTpl(spec.name);
        if (summaryPriceTag) summaryPriceTag.textContent = `${displayFormatted}${suffix}`;
        if (summaryFxMeta) summaryFxMeta.textContent = fxLine;
        if (summaryDisplayAmount) summaryDisplayAmount.textContent = `${displayFormatted}${suffix}`;
        if (summarySettleAmount) summarySettleAmount.textContent = `${settleFormatted}${suffix}`;
        if (summaryDueToday) summaryDueToday.textContent = `${displayFormatted}${suffix}`;
        if (providerBadge) providerBadge.textContent = provider === 'lemonsqueezy' ? 'Lemon Squeezy' : 'Creem MoR';
        if (submitCheckoutBtn && !submitCheckoutBtn.classList.contains('loading')) {
            submitCheckoutBtn.textContent = t.submitBtn(`${settleFormatted}${suffix}`);
        }

        renderFeatureTree(spec);
        updateAuthLinks();
    }

    function currentCheckoutRelativeUrl() {
        const { tier, billing, currency, displayCurrency, provider } = getSelectedPlanState();
        const params = new URLSearchParams({
            tier,
            billing,
            currency,
            display_currency: displayCurrency,
            provider,
            lang: locale
        });
        return `checkout.html?${params.toString()}`;
    }

    function updateAuthLinks() {
        const encoded = encodeURIComponent(currentCheckoutRelativeUrl());
        if (loginLink) loginLink.href = `login.html?redirect=${encoded}&lang=${locale}`;
        if (signupLink) signupLink.href = `signup.html?redirect=${encoded}&lang=${locale}`;
    }

    function applyInitialParams() {
        const params = new URLSearchParams(window.location.search);
        const tier = params.get('tier');
        const billing = params.get('billing');
        const displayCur = params.get('display_currency') || params.get('currency');
        const provider = params.get('provider') || config?.billingProvider;

        if (tier && CATALOG[tier] && tierSelect) tierSelect.value = tier;
        if ((billing === 'annual' || billing === 'monthly') && billingSelect) billingSelect.value = billing;
        if (currencySelect) {
            if (displayCur && fxApi?.CURRENCIES[displayCur.toLowerCase()]) {
                currencySelect.value = displayCur.toLowerCase();
            } else if (fxApi) {
                currencySelect.value = fxApi.getPreferredCurrency(locale);
            }
        }
        if (billingCountry) {
            billingCountry.value = LOCALE_DEFAULT_COUNTRY[locale] || 'US';
        }
        if ((provider === 'lemonsqueezy' || provider === 'creem') && providerSelect) {
            providerSelect.value = provider;
        }
    }

    function selectPaymentRail(railId, fromExpress = false) {
        selectedExpressMethod = fromExpress ? railId : null;
        document.querySelectorAll('[data-method-card]').forEach((card) => {
            const isCardMatch = !fromExpress && card.dataset.methodCard === railId;
            card.classList.toggle('is-selected', isCardMatch);
            const radio = card.querySelector('input[type="radio"]');
            if (radio) radio.checked = isCardMatch;
        });
        document.querySelectorAll('[data-express-method]').forEach((btn) => {
            btn.classList.toggle('is-active', fromExpress && btn.dataset.expressMethod === railId);
        });
        if (paymentRailNote) {
            paymentRailNote.textContent = t.railNotes[railId] || t.railNotes.card;
        }
    }

    function setupPaymentSelectors() {
        document.querySelectorAll('[data-method-card]').forEach((card) => {
            card.addEventListener('click', () => {
                selectPaymentRail(card.dataset.methodCard || 'card', false);
            });
        });
        document.querySelectorAll('[data-express-method]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const method = btn.dataset.expressMethod || 'apple_pay';
                selectPaymentRail(method, true);
                if (!currentSession?.user) {
                    step1Actions?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    showStatus(t.errSignInFirst, 'info');
                } else if (getStepUpOtpRemainingSeconds(currentSession) <= 0) {
                    step2FormBox?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    showStatus(t.errOtpNeeded, 'info');
                } else if (!turnstileApi?.getToken()) {
                    turnstileContainer?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    showStatus(t.errTurnstileWait, 'info');
                } else if (!consentCheckbox?.checked || !autoRenewCheckbox?.checked) {
                    consentCheckbox?.focus();
                    showStatus(t.errConsent1, 'info');
                } else {
                    handleSubmitCheckout();
                }
            });
        });
        billingCountry?.addEventListener('change', () => {
            const suggested = COUNTRY_CURRENCY[billingCountry.value];
            if (suggested && currencySelect && fxApi?.CURRENCIES[suggested]) {
                currencySelect.value = suggested;
                fxApi.setPreferredCurrency(suggested);
                updateSummary();
            }
        });
    }

    async function invokeBillingApi(method, path, payload) {
        if (!supabaseClient) throw new Error(t.errSdk);
        const functionName = window.ATLAS_AI_CONFIG?.apiFunctionName || 'atlas-os-api';
        const { data, error } = await supabaseClient.functions.invoke(functionName, {
            body: { method, path, payload: payload || {} }
        });
        if (error) {
            let msg = error.message || t.errCreateOrder;
            if (typeof error.context?.clone === 'function') {
                try {
                    const parsed = await error.context.clone().json();
                    if (typeof parsed?.error === 'string') msg = parsed.error;
                    else if (typeof parsed?.message === 'string') msg = parsed.message;
                } catch (_) {}
            }
            throw new Error(msg);
        }
        if (data && typeof data.error === 'string') throw new Error(data.error);
        return data;
    }

    function renderSessionSteps() {
        if (!currentSession?.user) {
            step1Badge.textContent = t.signedOutBadge;
            step1Badge.dataset.state = 'warning';
            step1Desc.textContent = t.signedOutDesc;
            step1Actions.hidden = false;
            step2Badge.textContent = t.waitingLoginBadge;
            step2Badge.dataset.state = '';
            step2FormBox.hidden = true;
            submitCheckoutBtn.disabled = true;
            return;
        }

        const user = currentSession.user;
        const contactLabel = user.email || user.phone || user.id;
        step1Badge.textContent = t.signedInBadge;
        step1Badge.dataset.state = 'verified';
        step1Desc.textContent = t.signedInDesc(contactLabel);
        step1Actions.hidden = true;

        if (billingEmail && !billingEmail.value && user.email) {
            billingEmail.value = user.email;
        }

        const otpRemaining = getStepUpOtpRemainingSeconds(currentSession);
        if (otpRemaining > 0) {
            const mins = Math.ceil(otpRemaining / 60);
            step2Badge.textContent = t.otpValidBadge(mins);
            step2Badge.dataset.state = 'verified';
            step2Desc.textContent = t.otpValidDesc;
            step2FormBox.hidden = true;
        } else {
            step2Badge.textContent = t.otpNeededBadge;
            step2Badge.dataset.state = 'warning';
            step2Desc.textContent = user.email ? t.otpNeededEmail(user.email) : t.otpNeededPhone(user.phone);
            step2FormBox.hidden = false;
        }

        refreshTurnstileStepBadge();
        submitCheckoutBtn.disabled = false;
    }

    function refreshTurnstileStepBadge() {
        if (!turnstileApi || !turnstileApi.isConfigured()) {
            step3Badge.textContent = t.turnstileMissing;
            step3Badge.dataset.state = 'warning';
            return;
        }
        if (turnstileApi.getToken()) {
            step3Badge.textContent = t.turnstileOk;
            step3Badge.dataset.state = 'verified';
        } else {
            step3Badge.textContent = t.turnstileWait;
            step3Badge.dataset.state = '';
        }
    }

    function startResendCooldown() {
        window.clearInterval(resendTimer);
        resendCooldown = 60;
        sendStepUpOtpBtn.disabled = true;
        sendStepUpOtpBtn.textContent = t.resendCooldown(resendCooldown);
        resendTimer = window.setInterval(() => {
            resendCooldown -= 1;
            if (resendCooldown <= 0) {
                window.clearInterval(resendTimer);
                resendCooldown = 0;
                sendStepUpOtpBtn.disabled = false;
                sendStepUpOtpBtn.textContent = t.resendOtp;
                return;
            }
            sendStepUpOtpBtn.textContent = t.resendCooldown(resendCooldown);
        }, 1000);
    }

    async function handleSendStepUpOtp() {
        if (!currentSession?.user) return;
        if (!turnstileApi || !turnstileApi.isConfigured()) {
            showStatus(t.errTurnstileMissing, 'error');
            return;
        }
        const captchaToken = turnstileApi.getToken();
        if (!captchaToken) {
            showStatus(t.errTurnstileWait, 'error');
            turnstileContainer?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        const user = currentSession.user;
        const isEmail = Boolean(user.email);
        if (!isEmail && !user.phone) {
            showStatus(t.signedOutDesc, 'error');
            return;
        }

        setBusy(sendStepUpOtpBtn, true, t.sendingOtp);
        let startedCooldown = false;
        try {
            const payload = isEmail
                ? { email: user.email, options: { shouldCreateUser: false, captchaToken } }
                : { phone: user.phone, options: { shouldCreateUser: false, captchaToken } };
            const { error } = await supabaseClient.auth.signInWithOtp(payload);
            if (error) throw error;
            stepUpVerifyGroup.hidden = false;
            stepUpOtpInput.focus();
            showStatus(isEmail ? t.errSentEmail(user.email) : t.errSentPhone(user.phone), 'success');
            startedCooldown = true;
            startResendCooldown();
        } catch (err) {
            showStatus(err?.message || t.errCreateOrder, 'error');
        } finally {
            turnstileApi.reset();
            refreshTurnstileStepBadge();
            if (!startedCooldown) {
                setBusy(sendStepUpOtpBtn, false, t.sendOtp);
            } else {
                sendStepUpOtpBtn.classList.remove('loading');
            }
        }
    }

    async function handleVerifyStepUpOtp() {
        if (!currentSession?.user) return;
        const code = stepUpOtpInput.value.trim();
        if (!/^\d{6,8}$/.test(code)) {
            showStatus(t.errInvalidOtp, 'error');
            stepUpOtpInput.focus();
            return;
        }

        const user = currentSession.user;
        setBusy(verifyStepUpOtpBtn, true, t.verifyingOtp);
        try {
            const verifyArgs = user.email
                ? { email: user.email, token: code, type: 'email' }
                : { phone: user.phone, token: code, type: 'sms' };
            const { data, error } = await supabaseClient.auth.verifyOtp(verifyArgs);
            if (error) throw error;
            if (data?.session) currentSession = data.session;
            else {
                const refreshed = await supabaseClient.auth.getSession();
                currentSession = refreshed.data?.session || currentSession;
            }
            stepUpOtpInput.value = '';
            stepUpVerifyGroup.hidden = true;
            showStatus(t.errOtpVerified, 'success');
            renderSessionSteps();
        } catch (err) {
            showStatus(err?.message || t.errInvalidOtp, 'error');
        } finally {
            setBusy(verifyStepUpOtpBtn, false, t.verifyOtpBtn);
        }
    }

    function isTrustedExternalCheckoutUrl(rawUrl) {
        try {
            const parsed = new URL(rawUrl);
            if (parsed.protocol !== 'https:') return false;
            const host = parsed.hostname.toLowerCase();
            return host.endsWith('.creem.io') || host === 'creem.io' ||
                host.endsWith('.lemonsqueezy.com') || host === 'lemonsqueezy.com';
        } catch (_) {
            return false;
        }
    }

    async function handleSubmitCheckout() {
        if (!currentSession?.user) {
            showStatus(t.errSignInFirst, 'error');
            step1Actions?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        if (getStepUpOtpRemainingSeconds(currentSession) <= 0) {
            showStatus(t.errOtpNeeded, 'error');
            step2FormBox?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        if (!turnstileApi || !turnstileApi.isConfigured()) {
            showStatus(t.errTurnstileMissing, 'error');
            return;
        }
        const turnstileToken = turnstileApi.getToken();
        if (!turnstileToken) {
            showStatus(t.errTurnstileWait, 'error');
            turnstileContainer?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        if (!consentCheckbox?.checked) {
            showStatus(t.errConsent1, 'error');
            consentCheckbox?.focus();
            return;
        }
        if (autoRenewCheckbox && !autoRenewCheckbox.checked) {
            showStatus(t.errConsent2, 'error');
            autoRenewCheckbox.focus();
            return;
        }

        const { tier, billing, currency, provider } = getSelectedPlanState();
        setBusy(submitCheckoutBtn, true, t.submitting);
        try {
            const successUrl = new URL('checkout.html', window.location.href);
            successUrl.searchParams.set('tier', tier);
            successUrl.searchParams.set('billing', billing);
            successUrl.searchParams.set('provider', provider);
            successUrl.searchParams.set('lang', locale);
            successUrl.searchParams.set('payment_return', '1');

            const billingDetails = {
                first_name: ($('billingFirstName')?.value || '').trim().slice(0, 80),
                last_name: ($('billingLastName')?.value || '').trim().slice(0, 80),
                country: billingCountry?.value || '',
                email: ($('billingEmail')?.value || '').trim().slice(0, 160),
                city: ($('billingCity')?.value || '').trim().slice(0, 80),
                state: ($('billingState')?.value || '').trim().slice(0, 80),
                postal_code: ($('billingPostal')?.value || '').trim().slice(0, 32),
                organization: ($('billingOrg')?.value || '').trim().slice(0, 120),
                account_type: $('billingAccountType')?.value || 'personal',
                preferred_method: selectedExpressMethod || 'card'
            };

            const result = await invokeBillingApi('POST', '/api/billing/checkout', {
                tier_id: tier,
                billing_cycle: billing,
                currency,
                provider,
                turnstile_token: turnstileToken,
                success_url: successUrl.href,
                billing_details: billingDetails
            });

            if (!result?.checkout_url || !isTrustedExternalCheckoutUrl(result.checkout_url)) {
                throw new Error(t.errRedirectHost);
            }

            showStatus(t.redirecting, 'success');
            window.location.assign(result.checkout_url);
        } catch (err) {
            showStatus(err?.message || t.errCreateOrder, 'error');
        } finally {
            turnstileApi.reset();
            refreshTurnstileStepBadge();
            submitCheckoutBtn.classList.remove('loading');
            submitCheckoutBtn.disabled = false;
            updateSummary();
        }
    }

    async function checkReturnedOrderStatus(orderId) {
        if (!orderId || !currentSession) return;
        orderReturnPanel.hidden = false;
        orderStatusBadge.textContent = '...';
        orderStatusBadge.dataset.state = '';
        try {
            const data = await invokeBillingApi('GET', `/api/billing/order?id=${encodeURIComponent(orderId)}`);
            const status = data?.order?.status || 'pending';
            const tierName = data?.order?.tier_id ? `ATLAS ${data.order.tier_id.toUpperCase()}` : '';
            if (status === 'paid') {
                orderStatusBadge.textContent = t.orderPaidBadge;
                orderStatusBadge.dataset.state = 'verified';
                orderStatusDetail.textContent = t.orderPaidDetail(orderId, tierName);
                showStatus(t.orderPaidDetail(orderId, tierName), 'success');
            } else if (status === 'failed' || status === 'canceled' || status === 'refunded') {
                orderStatusBadge.textContent = status;
                orderStatusBadge.dataset.state = 'warning';
                orderStatusDetail.textContent = t.orderFailedDetail(orderId, status);
            } else {
                orderStatusBadge.textContent = t.orderPendingBadge;
                orderStatusBadge.dataset.state = 'warning';
                orderStatusDetail.textContent = t.orderPendingDetail(orderId);
            }
        } catch (err) {
            orderStatusBadge.textContent = 'Error';
            orderStatusBadge.dataset.state = 'warning';
            orderStatusDetail.textContent = err?.message || t.errCreateOrder;
        }
    }

    async function init() {
        applyLocaleLabels();
        applyInitialParams();
        setupPaymentSelectors();
        updateSummary();

        if (fxApi) {
            fxApi.subscribe(() => updateSummary());
            fxApi.refreshRates().catch(() => {});
        }

        [tierSelect, billingSelect, currencySelect, providerSelect].forEach((el) => {
            el?.addEventListener('change', () => {
                if (el === currencySelect && fxApi) {
                    fxApi.setPreferredCurrency(currencySelect.value);
                }
                updateSummary();
            });
        });

        if (!sdk || typeof sdk.createClient !== 'function' || !config?.url || !config?.publishableKey) {
            showStatus(t.errSdk, 'error');
            submitCheckoutBtn.disabled = true;
            return;
        }

        supabaseClient = sdk.createClient(config.url, config.publishableKey, {
            auth: { autoRefreshToken: true, detectSessionInUrl: true, persistSession: true }
        });

        if (turnstileApi && turnstileContainer) {
            await turnstileApi.mount(turnstileContainer, {
                action: 'atlas_checkout',
                requiredWhenMissing: true,
                unconfiguredHint: t.errTurnstileMissing,
                onToken() { refreshTurnstileStepBadge(); },
                onExpired() { refreshTurnstileStepBadge(); },
                onError(msg) {
                    refreshTurnstileStepBadge();
                    showStatus(`Turnstile: ${msg}`, 'error');
                }
            });
        }

        const { data, error } = await supabaseClient.auth.getSession();
        if (error) {
            showStatus(error.message || t.errSdk, 'error');
        }
        currentSession = data?.session || null;
        renderSessionSteps();

        if (currentSession) {
            try {
                const statusRes = await invokeBillingApi('GET', '/api/billing/status');
                if ((statusRes?.provider === 'lemonsqueezy' || statusRes?.provider === 'creem') && !new URLSearchParams(window.location.search).has('provider')) {
                    providerSelect.value = statusRes.provider;
                    updateSummary();
                }
                if (statusRes?.entitlement?.status === 'active') {
                    step1Desc.textContent += t.activeTierSuffix(String(statusRes.entitlement.tier_id || 'free').toUpperCase());
                }
            } catch (_) {}

            const returnedOrderId = new URLSearchParams(window.location.search).get('order_id');
            if (returnedOrderId) checkReturnedOrderStatus(returnedOrderId);
        }

        sendStepUpOtpBtn?.addEventListener('click', handleSendStepUpOtp);
        verifyStepUpOtpBtn?.addEventListener('click', handleVerifyStepUpOtp);
        submitCheckoutBtn?.addEventListener('click', handleSubmitCheckout);
        refreshOrderStatusBtn?.addEventListener('click', () => {
            const oid = new URLSearchParams(window.location.search).get('order_id');
            if (oid) checkReturnedOrderStatus(oid);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
