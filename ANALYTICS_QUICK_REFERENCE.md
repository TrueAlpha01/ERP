# 📊 Analytics Platform - Quick Reference

**Fast lookup guide for analytics system**

---

## 🚀 5-Minute Quick Start

```bash
# 1. Install
npm install @anthropic-ai/sdk

# 2. Add API Key to .env.local
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxx

# 3. Start
npm run dev

# 4. Visit
http://localhost:3000/analytics
```

---

## 📱 Dashboard Features

| Feature | Location | What It Shows |
|---------|----------|---------------|
| **KPI Cards** | Top | Revenue, Profit, Growth, Items Sold |
| **Executive Summary** | Top Blue Box | Business status in 2-3 sentences |
| **AI Insights** | Left Panel | Key findings, opportunities |
| **Alerts** | Right Panel | Warnings & risks (color-coded) |
| **30-Day Forecast** | Bottom Left | Projected revenue & profit |
| **Recommendations** | Bottom Right | Top 3 actions to take |
| **Top Products** | Bottom Table | Revenue, profit, margin by product |
| **Profit Optimization** | Expandable | Immediate actions & strategies |

---

## 🔌 API Endpoints

### Dashboard Metrics
```bash
GET /api/analytics/dashboard

Response includes:
- Today's stats (revenue, items, customers)
- Monthly summary (total profit, margin)
- Growth rates (vs last month)
- 30-day forecast
- Top 5 products
```

### AI Insights
```bash
GET /api/analytics/ai-insights?optimization=true&summary=true

Response includes:
- Key insights & opportunities
- Risk alerts
- Profit optimization tips
- Executive summary
- Recommendations
```

### Forecasts
```bash
GET /api/analytics/forecast?days=30

Parameters:
- days: 30, 90, or 365

Response:
- Projected revenue
- Projected profit
- Growth rate
- Confidence level
```

---

## 💾 Database Collections

### `analytics/daily_stats`
**Updated:** Daily at 11 PM

```javascript
{
  date: "2024-03-26",           // YYYY-MM-DD
  totalRevenue: 2500,           // Sum of invoices
  totalItems: 892,              // Item quantities
  invoiceCount: 45,             // Number of sales
  uniqueCustomers: 38,          // Unique IDs
  averageTransaction: 55.56,    // Revenue/invoices
  topProduct: "LAY001",         // Highest revenue item
  lastUpdated: Timestamp        // System timestamp
}
```

### `analytics/product_performance`
**Updated:** Monthly

```javascript
{
  productId: "LAY001",
  productName: "Lays Chips",
  monthYear: "2024-03",         // YYYY-MM
  unitsSold: 450,
  revenue: 22500,               // Price * Quantity
  profit: 4500,                 // Revenue - Cost
  profitMargin: 20,             // % of revenue
  lastUpdated: Timestamp
}
```

### `analytics/monthly_summary`
**Updated:** Last day of month

```javascript
{
  monthYear: "2024-03",
  totalRevenue: 75000,
  totalProfit: 20000,
  profitMargin: 26.67,          // (Profit/Revenue)*100
  invoiceCount: 1250,
  itemsSold: 28500,
  uniqueCustomers: 892,
  topCategory: "Snacks",
  lastUpdated: Timestamp
}
```

---

## 🤖 AI Features

### Insights Generated
```
✅ Key observations about business
✅ Growth opportunities  
✅ Profit optimization tips
✅ Risk warnings
✅ Top 3 actions to take
✅ Executive summary
```

### How It Works
1. System collects sales data from invoices
2. Analytics engine calculates metrics
3. Claude AI analyzes the metrics
4. Returns insights in JSON format
5. Dashboard displays results

### Response Time
- First load: 5-10 seconds (Claude call)
- Subsequent loads: <1 second (cached)
- Refresh rate: Every 5 minutes

---

## 📊 Key Metrics

### Daily Metrics
```
Revenue          = Sum of all invoices today
Items Sold       = Total quantity sold today
Transactions     = Number of invoices today
Customers        = Unique customer IDs today
Avg Transaction  = Revenue ÷ Transactions
```

### Monthly Metrics
```
Total Revenue    = Sum of all invoices this month
Total Profit     = Revenue - Cost
Profit Margin    = (Profit ÷ Revenue) × 100
Average Item     = Items ÷ 30 days
Customer Count   = Unique customers this month
```

### Growth Metrics
```
Revenue Growth   = (Current - Previous) ÷ Previous × 100
Profit Growth    = (Current Profit - Previous) ÷ Previous × 100
Growth Factor    = Current ÷ Previous (as multiplier)
```

### Forecast Accuracy
```
Confidence Level:
0-50%   = Low (use with caution)
50-75%  = Medium (informative)
75-90%  = High (reliable)
90%+    = Very High (recommended for planning)
```

---

## ⚙️ Configuration

### Environment Variables (.env.local)

```env
# Required for AI features
ANTHROPIC_API_KEY=sk-ant-xxxxx

# Optional settings
ANALYTICS_BATCH_SIZE=100          # Records per batch
ANALYTICS_CACHE_HOURS=24          # Cache duration
ANALYTICS_UPDATE_HOUR=23          # Update time (0-23)
FORECAST_CONFIDENCE_MIN=70        # Min confidence %
```

---

## 🔧 Common Tasks

### Manually Generate Daily Stats
```javascript
import { generateDailyStats } from '@/lib/analytics-engine';

await generateDailyStats('2024-03-26');
```

### Get Product Performance
```javascript
import { calculateProductPerformance } from '@/lib/analytics-engine';

const products = await calculateProductPerformance('2024-03');
```

### Force Forecast Calculation
```javascript
import { generateForecast } from '@/lib/analytics-engine';

const forecast = await generateForecast(30); // 30-day forecast
```

### Generate AI Insights
```javascript
import { generateAnalyticsInsights } from '@/lib/ai-insights';

const insights = await generateAnalyticsInsights(analyticsData);
```

---

## 🎨 UI Components

### KPI Card (4 Types)

```jsx
<div className="bg-blue-600 text-white p-6 rounded-lg">
  <div className="text-sm opacity-90">Label</div>
  <div className="text-3xl font-bold mt-2">₹2500</div>
  <div className="text-sm opacity-75 mt-2">Subtitle</div>
</div>
```

### Insight Card
```jsx
{/* Auto-rendered from insights */}
- Title
- Description
- Impact (green text)
```

### Alert Box
```jsx
{/* Color-coded by severity */}
- High: Red background
- Medium: Yellow background  
- Low: Blue background
```

### Forecast Bar
```jsx
{/* Visual confidence indicator */}
Confidence bar fills based on percentage
```

---

## 🔍 Troubleshooting

### Dashboard shows "Loading..."
- Check internet connection
- Verify API key in `.env.local`
- Check browser console (F12)
- Restart dev server: `npm run dev`

### "No insights available"
- Need at least 1 invoice in database
- Wait 24 hours for first daily stats
- Check Firebase collections exist
- Run: `npm run test:analytics`

### API returns error 500
- Check `.env.local` has API key
- Verify Firestore connection
- Check CloudWatch/Firebase logs
- Email with error detail to support

### High latency on first load
- Normal: Claude API takes 5-10 seconds
- Check internet speed
- Reduce dashboard refresh frequency
- Consider caching results

### Missing products in forecast
- Products need at least 1 sale this month
- Check product cost prices are set
- Verify products in Firestore

---

## 📈 Performance Tips

### Speed Up Dashboard
```javascript
// Increase cache time
ANALYTICS_CACHE_HOURS=48

// Use batch updates
ANALYTICS_BATCH_SIZE=500

// Schedule updates off-hours
ANALYTICS_UPDATE_HOUR=23
```

### Reduce API Calls
- Cache responses: 5-minute auto-refresh
- Use `?optimization=true` only when needed
- Batch insights generation
- Reuse calculations

### Firebase Optimization
- Create composite indexes
- Use pagination (limit 50)
- Enable offline persistence
- Implement lazy loading

---

## 📚 File Reference

```
Analytics System Files:

Core
├── lib/analytics-engine.js       [Calculations]
├── lib/ai-insights.js            [Claude integration]

APIs
├── app/api/analytics/
│   ├── dashboard/route.js       [/api/analytics/dashboard]
│   ├── ai-insights/route.js     [/api/analytics/ai-insights]
│   └── forecast/route.js        [/api/analytics/forecast]

Frontend
├── app/analytics/page.js         [Main dashboard]

Documentation
├── ANALYTICS_PLATFORM.md         [System design]
├── ANALYTICS_IMPLEMENTATION_GUIDE.md [Setup]
└── ANALYTICS_QUICK_REFERENCE.md  [This file]
```

---

## 🎯 Key Takeaways

✅ Dashboard at `/analytics` shows real-time metrics
✅ AI provides insights via Claude API
✅ Data updates daily automatically
✅ Forecasts predict 30/90/365 days ahead
✅ All calculations cached for performance
✅ Mobile-responsive design
✅ One-click exports (coming soon)

---

## 💡 Best Practices

### For Owners
- Check dashboard daily
- Review AI recommendations
- Act on high-priority alerts
- Monitor growth vs forecast

### For Managers
- Use insights for planning
- Share forecasts with team
- Set targets using projections
- Track performance vs recommendations

### For Developers
- Add custom metrics as needed
- Cache expensive calculations
- Monitor Firebase quota
- Keep API key secure

---

## 🔗 Quick Links

| Resource | Link |
|----------|------|
| Dashboard | `/analytics` |
| Implementation Guide | `ANALYTICS_IMPLEMENTATION_GUIDE.md` |
| Platform Overview | `ANALYTICS_PLATFORM.md` |
| API Docs | `https://docs.anthropic.com` |
| Firebase Docs | `https://firebase.google.com/docs` |

---

**Last Updated:** 2024-03-26  
**Version:** 1.0  
**Status:** Production Ready ✅
