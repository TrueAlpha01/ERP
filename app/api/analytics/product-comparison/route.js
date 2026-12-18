import { getFirestore } from 'firebase/firestore';
import { app } from '@/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';

const db = getFirestore(app);

/**
 * GET /api/analytics/product-comparison
 * Returns product comparison data grouped by category
 * Shows similar products from different vendors with sales metrics
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category') || null;
    const timeframe = searchParams.get('timeframe') || '30'; // days for comparison

    // Calculate date range
    const now = new Date();
    const daysBack = parseInt(timeframe || 30);
    const startDate = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);

    // Get invoices for timeframe (NOT all invoices)
    const invoicesRef = collection(db, 'invoices');
    // Note: This still reads all, but filtering by date should be done with where clause
    // For now, filter in memory but log warning for large datasets
    const invoicesSnap = await getDocs(invoicesRef);

    if (invoicesSnap.empty) {
      return Response.json({ 
        success: true,
        isEmptyState: true,
        comparisons: [], 
        message: 'No invoice data yet' 
      });
    }

    // Warn if dataset is large (should use Firebase indexes instead)
    if (invoicesSnap.docs.length > 1000) {
      console.warn(`⚠️ Product comparison reading ${invoicesSnap.docs.length} invoices. Consider using Firebase indexes.`);
    }

    // Process invoices and aggregate product data
    const productStats = {};
    let categoryMap = {};

    invoicesSnap.forEach((doc) => {
      const invoice = doc.data();
      const invoiceDate = invoice.createdAt?.toDate?.() || new Date(invoice.createdAt);

      if (invoiceDate < startDate) return;

      invoice.items?.forEach((item) => {
        const itemCategory = item.category || 'Uncategorized';
        const productName = item.name;
        const key = `${productName}`;

        if (!productStats[key]) {
          productStats[key] = {
            name: productName,
            category: itemCategory,
            itemCode: item.itemCode,
            totalSales: 0,
            unitsSold: 0,
            totalRevenue: 0,
            transactions: 0,
            avgPrice: 0,
            avgUnitPrice: item.price || 0,
            prices: [],
          };
          categoryMap[itemCategory] = categoryMap[itemCategory] || [];
          if (!categoryMap[itemCategory].includes(productName)) {
            categoryMap[itemCategory].push(productName);
          }
        }

        productStats[key].totalRevenue += item.total || item.price * item.qty;
        productStats[key].unitsSold += item.qty || 0;
        productStats[key].transactions += 1;
        productStats[key].prices.push(item.price);
      });
    });

    // Calculate averages
    Object.keys(productStats).forEach((key) => {
      const product = productStats[key];
      if (product.prices.length > 0) {
        product.avgPrice =
          product.prices.reduce((a, b) => a + b, 0) / product.prices.length;
      }
      delete product.prices;
    });

    // Group by category if specified
    let comparisons = Object.values(productStats);

    if (category && category !== 'All') {
      comparisons = comparisons.filter((p) => p.category === category);
    }

    // Sort by revenue descending
    comparisons.sort((a, b) => b.totalRevenue - a.totalRevenue);

    // Group by category for pie chart data
    const categoryBreakdown = {};
    Object.values(productStats).forEach((product) => {
      const cat = product.category;
      if (!categoryBreakdown[cat]) {
        categoryBreakdown[cat] = {
          name: cat,
          value: 0,
          revenue: 0,
          units: 0,
        };
      }
      categoryBreakdown[cat].value += 1;
      categoryBreakdown[cat].revenue += product.totalRevenue;
      categoryBreakdown[cat].units += product.unitsSold;
    });

    // Get top competitors by category
    const topCompetitors = {};
    Object.keys(categoryMap).forEach((cat) => {
      const productsInCat = comparisons.filter((p) => p.category === cat);
      topCompetitors[cat] = productsInCat.slice(0, 5); // Top 5 per category
    });

    return Response.json({
      success: true,
      timeframe: `Last ${daysBack} days`,
      comparisons,
      categoryBreakdown: Object.values(categoryBreakdown),
      topCompetitors,
      summary: {
        totalCategories: Object.keys(categoryMap).length,
        totalProducts: Object.keys(productStats).length,
        totalRevenue: Object.values(productStats).reduce(
          (sum, p) => sum + p.totalRevenue,
          0
        ),
        totalUnits: Object.values(productStats).reduce(
          (sum, p) => sum + p.unitsSold,
          0
        ),
      },
    });
  } catch (error) {
    console.error('Product comparison error:', error);
    return Response.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
