# ✅ STEP-BY-STEP CHECKLIST

## 🎯 GOAL
Get SMS/WhatsApp delivery working in your Smart Bazaar app (choosing from 3 FREE options)

---

## ⚡ OPTION A: WhatsApp Cloud API (RECOMMENDED - 1000 free/month)

### Phase 1: Create Developer Account (10 min)
- [ ] Go to https://developers.facebook.com
- [ ] Click "Get Started"
- [ ] Create account with your email
- [ ] Verify email

### Phase 2: Create App (5 min)
- [ ] Go to https://developers.facebook.com/apps
- [ ] Click "Create App"
- [ ] Choose "Business" type
- [ ] Name: "Smart Bazaar POS"
- [ ] Fill required fields
- [ ] Click "Create App"

### Phase 3: Set Up WhatsApp (10 min)
- [ ] In app, find "WhatsApp" in Products
- [ ] Click "Set Up"
- [ ] Choose "WhatsApp Business Account"
- [ ] Follow Meta's setup wizard
- [ ] Create Business Account
- [ ] Create WhatsApp Business Account

### Phase 4: Get Credentials (5 min)
- [ ] Go to WhatsApp → API Setup
- [ ] Find "Phone Number ID" → **Copy this**
- [ ] Find "Business Account ID" → **Copy this**
- [ ] Click "Generate Token"
- [ ] See "Access Token" → **Copy this**
- [ ] Save all 3 in safe place

### Phase 5: Update Config (2 min)
- [ ] Open `.env.local` in project
- [ ] Find section: `# WhatsApp Cloud API`
- [ ] Paste Phone Number ID
- [ ] Paste Access Token
- [ ] Set: `WHATSAPP_API_VERSION=v21.0`
- [ ] Set: `MESSAGING_PROVIDER=whatsapp`

### Phase 6: Test (2 min)
- [ ] Terminal: `npm run dev`
- [ ] Go to localhost:3000/admin/setup
- [ ] Create Invoice with your phone
- [ ] Check WhatsApp → Bill should appear ✅

**Total Time**: 30-40 minutes | **Free Messages**: 1000/month

---

## ⚡ OPTION B: Infobip (FASTEST - 5 min setup)

### Phase 1: Sign Up (3 min)
- [ ] Go to https://www.infobip.com/en
- [ ] Click "Sign up"
- [ ] Choose "Developer"
- [ ] Fill email, password, phone
- [ ] Verify

### Phase 2: Get API Key (2 min)
- [ ] Log in to https://www.infobip.com/en/dev-corner/dashboard
- [ ] Find "API Keys" menu
- [ ] Click "Generate API Key"
- [ ] **Copy the key**

### Phase 3: Update Config (2 min)
- [ ] Open `.env.local`
- [ ] Find section: `# Infobip`
- [ ] Paste API Key
- [ ] Set: `MESSAGING_PROVIDER=infobip`

### Phase 4: Test (2 min)
- [ ] Terminal: `npm run dev`
- [ ] Go to localhost:3000/admin/setup
- [ ] Create Invoice
- [ ] Check SMS → Message should appear ✅

**Total Time**: 10 minutes | **Free Messages**: ~50-100/month

---

## ⚡ OPTION C: AWS SNS (RELIABLE - 15 min setup)

### Phase 1: Create AWS Account (5 min)
- [ ] Go to https://aws.amazon.com
- [ ] Click "Create AWS Account"
- [ ] Fill details
- [ ] Add payment method

### Phase 2: Get Credentials (5 min)
- [ ] Log in to AWS Console
- [ ] Search: "SNS"
- [ ] Click "Simple Notification Service"
- [ ] Create SMS topic/configuration
- [ ] Get Access Key ID → **Copy**
- [ ] Get Secret Access Key → **Copy**

### Phase 3: Update Config (2 min)
- [ ] Open `.env.local`
- [ ] Find section: `# AWS SNS`
- [ ] Paste Access Key ID
- [ ] Paste Secret Access Key
- [ ] Set region: `us-east-1`
- [ ] Set: `MESSAGING_PROVIDER=aws`

### Phase 4: Test (2 min)
- [ ] Terminal: `npm run dev`
- [ ] Go to localhost:3000/admin/setup
- [ ] Create Invoice
- [ ] Check SMS → Message should arrive ✅

**Total Time**: 15 minutes | **Free Messages**: 100/month (12 months)

---

## 🔍 VERIFICATION CHECKLIST

After setup, verify everything works:

### During Invoice Creation:
- [ ] System accepts phone number
- [ ] Shows success message
- [ ] Message says which provider (WhatsApp/SMS)

### On Your Phone:
- [ ] Received bill via WhatsApp or SMS ✅
- [ ] Bill shows all items
- [ ] Bill shows total amount

### In Browser Console (F12):
- [ ] No error messages
- [ ] Check Network tab → /api/sendBill returns 200

### Error Troubleshooting:
- [ ] Error: "No messaging provider configured" 
  → Check `.env.local` has credentials
  
- [ ] Error: "Invalid token"
  → Regenerated token or wrong credentials
  
- [ ] Message not received
  → Check phone has WhatsApp/SMS enabled
  → Check number format (with country code)

---

## 🎊 SUCCESS INDICATORS

✅ **All Set If You See**:
- App starts without errors
- Invoice creates successfully
- Bill delivered to phone
- Shows which method (WhatsApp/SMS)

✅ **Ready for Production If**:
- Sent 5+ test invoices
- All delivered successfully
- No errors in console
- Credentials stored securely

---

## 🆘 COMMON ISSUES & FIXES

| Issue | Solution |
|-------|----------|
| "No provider configured" | Add credentials to `.env.local`, restart `npm run dev` |
| "Invalid token" | Regenerate from provider dashboard |
| Message not received | Check phone format with country code (+91...) |
| App crashes on startup | Check `.env.local` syntax (no extra spaces) |
| 401 Error | Credentials are incorrect, copy again |
| Rate limited | Exceeded free tier, wait until next month |

---

## 📞 PROVIDER SUPPORT

**WhatsApp Issues**:
- Docs: https://developers.facebook.com/docs/whatsapp
- Status: https://business.facebook.com/wa/manage
- Get Help: [WHATSAPP_API_SETUP.md](./WHATSAPP_API_SETUP.md)

**Infobip Issues**:
- Dashboard: https://www.infobip.com/en/dev-corner/dashboard
- Docs: https://www.infobip.com/docs
- Get Help: [INFOBIP_SETUP.md](./INFOBIP_SETUP.md)

**AWS Issues**:
- Console: https://console.aws.amazon.com
- Docs: https://docs.aws.amazon.com/sns/
- Get Help: [FREE_SMS_WHATSAPP_COMPARISON.md](./FREE_SMS_WHATSAPP_COMPARISON.md)

---

## 📋 FINAL CHECKLIST

### Before You Start:
- [ ] I chose one provider (WhatsApp/Infobip/AWS)
- [ ] I have time to set it up (5-40 min)
- [ ] I have a phone to test with

### After Setup:
- [ ] Credentials added to `.env.local`
- [ ] App restarted (`npm run dev`)
- [ ] Test invoice created
- [ ] Bill received on phone
- [ ] Success message shown

### Optional - Go Premium Later:
- [ ] (Skip for now) Set up message templates
- [ ] (Skip for now) Enable customer replies
- [ ] (Skip for now) Add multiple phone numbers

---

## 🚀 YOU'RE READY!

Pick Option A, B, or C above and follow the checklist.

**Questions?** Check error message displayed + search [FAQ guide](./FREE_SMS_WHATSAPP_COMPARISON.md)

**All Done?** Your Smart Bazaar POS now has automatic bill delivery! 🎉

---

## ⏰ TIME ESTIMATES

| Provider | Setup | Difficulty | Next Steps |
|----------|-------|------------|-----------|
| WhatsApp | 30-40 min | Medium | [Guide](./WHATSAPP_API_SETUP.md) |
| Infobip | 5-10 min | Easy | [Guide](./INFOBIP_SETUP.md) |
| AWS SNS | 15-20 min | Medium | [Comparison](./FREE_SMS_WHATSAPP_COMPARISON.md) |

**Choose by your needs:**
- Most free messages → WhatsApp
- Fastest setup → Infobip
- Already using AWS → AWS SNS

