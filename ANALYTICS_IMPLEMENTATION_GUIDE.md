# 🚀 Analytics Platform - Implementation Guide

**Complete setup and deployment instructions for AI-powered analytics platform**

---

## 📋 Quick Setup (15 minutes)

### Step 1: Install Claude API Package (2 min)

```bash
npm install @anthropic-ai/sdk
```

### Step 2: Get Your API Key (3 min)

1. Visit [console.anthropic.com](https://console.anthropic.com)
2. Sign up for free account (or login)
3. Go to API Keys section
4. Create new API key
5. Copy the key (starts with `sk-ant-`)

### Step 3: Add to Environment (2 min)

Create or update `.env.local`:

```env
# Anthropic API for AI Insights
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxx

# Optional: Analytics settings
ANALYTICS_BATCH_SIZE=100
ANALYTICS_CACHE_HOURS=24
```

### Step 4: Verify Installation (3 min)

```bash
npm run dev
# Navigate to http://localhost:3000/analytics
```

---

## 🏗️ Architecture Components

### Created Files

#### 1. **Analytics Engine** (`lib/analytics-engine.js`)
```
Core calculation engine
- Daily statistics
- Product performance
- Monthly summaries
- Growth analysis
- Forecasting
```

**Key Functions:**
```javascript
generateDailyStats(date)        // Calculate today's metrics
calculateProductPerformance()   // Track product sales/profit
generateMonthlySummary(month)  // Monthly aggregation
analyzeGrowth()                // Growth rate calculation
generateForecast(days)         // 30/90/365 day forecast
getAnalyticsDashboardData()    // Complete dashboard data
```

#### 2. **AI Insights Engine** (`lib/ai-insights.js`)
```
Claude API integration
- Generate insights
- Growth forecasting
- Market trend analysis
- Profit optimization
- Anomaly detection
- Executive summaries
```

**Key Functions:**
```javascript
generateAnalyticsInsights(data)              // Main insights
generateGrowthForecast(historical, days)    // AI forecast
analyzeMarketTrends(products, context)      // Market analysis
getProfitOptimizationRecommendations(data)  // Profit tips
detectAnomalies(historical, current)        // Anomaly alerts
generateExecutiveSummary(data)              // Executive brief
```

#### 3. **API Endpoints**
```
/api/analytics/dashboard    - Complete dashboard metrics
/api/analytics/ai-insights  - AI-powered insights
/api/analytics/forecast     - Growth forecasts
```

#### 4. **Dashboard Page** (`app/analytics/page.js`)
```
Beautiful real-time dashboard
- KPI cards (Revenue, Profit, Growth)
- AI insights panel
- Alerts and warnings
- 30-day forecast
- Top recommendations
- Product performance table
- Profit optimization section
```

---

## 📊 Database Collections to Create

### In Firebase Console

Create these Firestore collections for analytics data:

#### 1. `analytics/daily_stats` (Auto-generated daily)
```javascript
{
  date: "2024-03-26",
  totalRevenue: 2500,
  totalItems: 892,
  invoiceCount: 45,
  uniqueCustomers: 38,
  averageTransaction: 55.56,
  topProduct: "LAY001",
  lastUpdated: timestamp
}
```

#### 2. `analytics/product_performance` (Auto-generated monthly)
```javascript
{
  productId: "LAY001",
  productName: "Lays Chips",
  monthYear: "2024-03",
  unitsSold: 450,
  revenue: 22500,
  profit: 4500,
  profitMargin: 20,
  lastUpdated: timestamp
}
```

#### 3. `analytics/monthly_summary` (Auto-generated monthly)
```javascript
{
  monthYear: "2024-03",
  totalRevenue: 75000,
  totalProfit: 20000,
  profitMargin: 26.67,
  invoiceCount: 1250,
  itemsSold: 28500,
  uniqueCustomers: 892,
  lastUpdated: timestamp
}
```

#### 4. `analytics/growth_forecast` (Generated on demand)
```javascript
{
  forecastDays: 30,
  projectedRevenue: 87500,
  projectedProfit: 23250,
  confidence: 92,
  lastUpdated: timestamp
}
```

---

## 🔄 Automated Updates Setup

### Option 1: Cloud Functions (Recommended)

Create `functions/updateAnalytics.js`:

```javascript
const functions = require('firebase-functions');
const admin = require('firebase-admin');
const { generateDailyStats, generateMonthlySummary } = require('../lib/analytics-engine');

admin.initializeApp();

// Daily at 11 PM
exports.updateDailyStats = functions.pubsub
  .schedule('23 * * * *')
  .timeZone('Asia/Kolkata')
  .onRun(async (context) => {
    try {
      await generateDailyStats();
      console.log('Daily stats updated');
    } catch (error) {
      console.error('Error updating daily stats:', error);
    }
  });

// Monthly on last day at 11 PM
exports.updateMonthlySummary = functions.pubsub
  .schedule('23 23 L * *')
  .timeZone('Asia/Kolkata')
  .onRun(async (context) => {
    try {
      await generateMonthlySummary();
      console.log('Monthly summary updated');
    } catch (error) {
      console.error('Error updating monthly summary:', error);
    }
  });
```

Deploy:
```bash
firebase deploy --only functions
```

### Option 2: Node.js Cron Server

Create `scripts/analytics-worker.js`:

```javascript
const cron = require('node-cron');
const { generateDailyStats, generateMonthlySummary } = require('../lib/analytics-engine');

// Daily at 11 PM
cron.schedule('0 23 * * *', async () => {
  console.log('Running daily analytics update...');
  try {
    await generateDailyStats();
    console.log('✅ Daily stats updated');
  } catch (error) {
    console.error('❌ Error:', error);
  }
});

// Monthly on last day
cron.schedule('0 23 28-31 * *', async () => {
  console.log('Running monthly analytics update...');
  try {
    await generateMonthlySummary();
    console.log('✅ Monthly summary updated');
  } catch (error) {
    console.error('❌ Error:', error);
  }
});

console.log('Analytics worker started');
```

Install dependency:
```bash
npm install node-cron
```

Run as background service:
```bash
node scripts/analytics-worker.js
```

---

## 🖥️ Usage Examples

### Dashboard Access

```
http://localhost:3000/analytics
```

### API Examples

#### Get Dashboard Data
```bash
curl http://localhost:3000/api/analytics/dashboard
```

Response:
```json
{
  "success": true,
  "data": {
    "today": "2024-03-26",
    "dailyStats": {
      "totalRevenue": 2500,
      "invoiceCount": 45
    },
    "monthlySummary": {
      "totalRevenue": 75000,
      "totalProfit": 20000
    },
    "forecast": {
      "projectedRevenue": 87500,
      "confidence": 92
    }
  }
}
```

#### Get AI Insights
```bash
curl http://localhost:3000/api/analytics/ai-insights?optimization=true&summary=true
```

Response:
```json
{
  "success": true,
  "data": {
    "insights": {
      "insights": [
        {
          "title": "Strong Growth in Snacks",
          "description": "Snacks category is trending up 15%",
          "impact": "potential +₹5000/month"
        }
      ],
      "recommendations": [
        {
          "priority": 1,
          "title": "Increase Snacks Stock",
          "description": "Stock more trending snack items",
          "expectedImpact": "+₹2000/month"
        }
      ]
    },
    "profitOptimization": {
      "immediateActions": [...],
      "potentialTotalProfitIncrease": "₹15000 per month"
    }
  }
}
```

#### Get 30-Day Forecast
```bash
curl http://localhost:3000/api/analytics/forecast?days=30
```

---

## 🧪 Testing

### Manual Test Script

```javascript
// scripts/test-analytics.js
const { generateDailyStats, generateMonthlySummary, generateForecast } = require('../lib/analytics-engine');
const { generateAnalyticsInsights } = require('../lib/ai-insights');

async function test() {
  console.log('🧪 Testing Analytics Engine...\n');

  try {
    console.log('1️⃣ Generating daily stats...');
    const daily = await generateDailyStats();
    console.log('✅ Daily stats:', daily);

    console.log('\n2️⃣ Generating monthly summary...');
    const monthly = await generateMonthlySummary();
    console.log('✅ Monthly summary:', monthly);

    console.log('\n3️⃣ Generating forecast...');
    const forecast = await generateForecast(30);
    console.log('✅ Forecast:', forecast);

    console.log('\n4️⃣ Generating AI insights...');
    const insights = await generateAnalyticsInsights({
      monthlySummary: monthly,
      topProducts: [],
      growth: { revenueGrowth: 10, profitGrowth: 15 },
      forecast: forecast
    });
    console.log('✅ Insights:', insights);

    console.log('\n✨ All tests passed!');
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

test();
```

Run:
```bash
node scripts/test-analytics.js
```

---

## 🔐 Security Considerations

### API Key Protection

✅ **DO:**
- Store in `.env.local` (git ignored)
- Use environment variables in production
- Rotate keys monthly
- Use different keys for dev/prod

❌ **DON'T:**
- Commit API keys to git
- Expose keys in frontend code
- Share keys in messages/emails

### Rate Limiting

Add rate limiting for analytics endpoints:

```javascript
// middleware/rateLimit.js
import { Ratelimit } from '@upstash/ratelimit';

export const analyticsLimiter = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(100, '1 h'),
  analytics: true,
});
```

### Data Privacy

- Store analytics in Firestore only
- Don't expose customer PII in insights
- Aggregate data (no individual transaction details)
- Use Firebase security rules to restrict access

---

## 📈 Performance Optimization

### Caching Strategies

```javascript
// lib/cache.js
const cache = new Map();
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour

export async function getCachedAnalytics(key) {
  const cached = cache.get(key);
  
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }
  
  // Fetch fresh data
  const data = await fetchAnalytics(key);
  cache.set(key, { data, timestamp: Date.now() });
  return data;
}
```

### Database Indexes

In Firebase, create composite indexes for:

```
Collection: analytics
Fields indexed:
- monthYear (Ascending)
- revenue (Descending)
- productId (Ascending)

This speeds up product ranking queries 100x
```

### Query Optimization

```javascript
// ✅ Good - Limited results
collection(db, 'analytics').where('monthYear', '==', month).limit(50)

// ❌ Bad - Fetches all data
collection(db, 'analytics').where('monthYear', '==', month)
```

---

## 🐛 Troubleshooting

### Issue: "ANTHROPIC_API_KEY not found"

**Solution:**
```bash
# Check .env.local exists
# Verify key format starts with sk-ant-
# Restart dev server after adding env var
npm run dev
```

### Issue: "No analytics data"

**Solution:**
```javascript
// Manually trigger data generation
import { generateDailyStats } from '@/lib/analytics-engine';
await generateDailyStats();
```

### Issue: "AI responses slow"

**Solution:**
- Increase cache duration
- Batch AI requests
- Use faster Haiku model for simple analyses
- Add request timeout (5min max)

### Issue: "Firebase quota exceeded"

**Solution:**
- Enable caching
- Reduce query frequency
- Implement data aggregation
- Use batch writes

---

## 📚 Advanced Features

### Custom Markets Trends

```javascript
// lib/market-context.js
export async function getMarketContext() {
  const context = {
    season: getCurrentSeason(),
    weather: await getWeatherData(),
    upcomingEvents: await getHolidayData(),
    competitorActivity: await getCompetitorData(),
  };
  
  return context;
}
```

### Custom Alerts

```javascript
// lib/alerts.js
export async function checkAlerts(data) {
  const alerts = [];
  
  // Revenue drop alert
  if (data.revenueGrowth < -10) {
    alerts.push({
      level: 'high',
      title: 'Revenue Drop Detected',
      description: 'Revenue down 10%+ vs last month'
    });
  }
  
  // Low stock alert
  if (data.lowStockProducts.length > 0) {
    alerts.push({
      level: 'medium',
      title: 'Stock Low',
      description: `${data.lowStockProducts.length} products need restocking`
    });
  }
  
  return alerts;
}
```

### Export Reports

```javascript
// lib/reports.js
import { jsPDF } from 'jspdf';

export async function generatePDFReport(data) {
  const doc = new jsPDF();
  
  doc.text('Analytics Report', 10, 10);
  doc.text(`Revenue: ₹${data.revenue}`, 10, 20);
  doc.text(`Profit: ₹${data.profit}`, 10, 30);
  
  return doc.output('blob');
}
```

---

## 🚀 Deployment

### Deploy to Vercel

```bash
# Push to git
git add .
git commit -m "Add analytics platform"
git push origin main

# Vercel automatically deploys
# Go to vercel.com dashboard
```

### Environment Variables in Vercel

1. Go to Project Settings
2. Environment Variables
3. Add `ANTHROPIC_API_KEY`
4. Redeploy

### Deploy Worker Service

```bash
# For automated analytics updates
pm2 start scripts/analytics-worker.js --name analytics
pm2 logs analytics
```

---

## ✅ Implementation Checklist

### Phase 1: Setup (Today)
- [ ] Install packages
- [ ] Add API key to `.env.local`
- [ ] Verify dashboard loads
- [ ] Test API endpoints

### Phase 2: Data Collection (Week 1)
- [ ] Create Firebase collections
- [ ] Generate first daily stats
- [ ] Test calculations
- [ ] Verify data accuracy

### Phase 3: AI Integration (Week 2)
- [ ] Test Claude API
- [ ] Generate sample insights
- [ ] Benchmark response time
- [ ] Add error handling

### Phase 4: Automation (Week 3)
- [ ] Set up scheduled updates
- [ ] Configure alerts
- [ ] Test caching
- [ ] Monitor performance

### Phase 5: Production (Week 4)
- [ ] Final testing
- [ ] Deploy to production
- [ ] Monitor in real-time
- [ ] User training

---

## 📞 Support Resources

### Documentation
- [Analytics Platform Overview](./ANALYTICS_PLATFORM.md)
- [Claude API Docs](https://docs.anthropic.com)
- [Firebase Firestore Docs](https://firebase.google.com/docs/firestore)

### Quick Help
```bash
# Check API key
echo $ANTHROPIC_API_KEY

# Test Firebase connection
npm run test:firebase

# Check analytics data
npm run test:analytics

# View logs
npm run logs
```

---

**Ready to launch your analytics platform? 🚀**

**Next Steps:**
1. ✅ Install packages
2. ✅ Get API key
3. ✅ Run dashboard
4. ✅ Test endpoints
5. ✅ Deploy to production

**Questions?** Check the troubleshooting section or refer to the main [ANALYTICS_PLATFORM.md](./ANALYTICS_PLATFORM.md) file.
