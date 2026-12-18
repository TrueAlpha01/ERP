import { getFirestoreDb } from '../firebase.js';
import { collection, addDoc, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import { usageTracker } from '../usage-tracker.js';
import { extensionManager } from '../extension-manager.js';

// Autonomous Reconciliation Agent
// Monitors stock discrepancies and resolves conflicts autonomously
export class ReconciliationAgent {
  constructor() {
    this.isActive = false;
    this.checkInterval = 5 * 60 * 1000; // 5 minutes
    this.intervalId = null;
  }

  // Start the reconciliation monitoring
  start() {
    if (!extensionManager.isEnabled('ai-reconciliation')) {
      console.log('Reconciliation Agent disabled');
      return;
    }

    if (this.isActive) return;

    this.isActive = true;
    console.log('Reconciliation Agent started');

    // Check for discrepancies immediately, then every 5 minutes
    this.checkDiscrepancies();
    this.intervalId = setInterval(() => this.checkDiscrepancies(), this.checkInterval);
  }

  // Stop the agent
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isActive = false;
    console.log('Reconciliation Agent stopped');
  }

  // Main reconciliation logic
  async checkDiscrepancies() {
    try {
      console.log('Checking for stock discrepancies...');
      const db = getFirestoreDb();

      // Get recent transactions (last 24 hours)
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const transactionsQuery = query(
        collection(db, 'invoices'),
        where('createdAt', '>', yesterday.toISOString())
      );

      const transactionsSnapshot = await getDocs(transactionsQuery);
      const transactions = transactionsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Analyze each transaction for discrepancies
      for (const transaction of transactions) {
        await this.analyzeTransaction(transaction);
      }

      console.log('Discrepancy check completed');

    } catch (error) {
      console.error('Error in discrepancy check:', error);
    }
  }

  // Analyze a single transaction for stock discrepancies
  async analyzeTransaction(transaction) {
    try {
      const db = getFirestoreDb();
      const discrepancies = [];

      for (const item of transaction.items) {
        // Get current stock from database
        const productDoc = await getDocs(query(
          collection(db, 'products'),
          where('itemCode', '==', item.itemCode)
        ));

        if (!productDoc.empty) {
          const product = { id: productDoc.docs[0].id, ...productDoc.docs[0].data() };
          const expectedStock = product.stock + item.qty; // Stock should have increased by the amount sold (negative inventory)

          // Check if there's a discrepancy (more than 5% difference)
          const discrepancyPercent = Math.abs((product.stock - expectedStock) / expectedStock) * 100;

          if (discrepancyPercent > 5) {
            discrepancies.push({
              productId: product.id,
              productName: product.name,
              expectedStock,
              actualStock: product.stock,
              discrepancy: product.stock - expectedStock,
              discrepancyPercent,
              transactionId: transaction.transactionId,
              itemCode: item.itemCode
            });
          }
        }
      }

      // Process any discrepancies found
      if (discrepancies.length > 0) {
        await this.resolveDiscrepancies(discrepancies, transaction);
      }

    } catch (error) {
      console.error('Error analyzing transaction:', error);
    }
  }

  // Attempt to resolve discrepancies autonomously
  async resolveDiscrepancies(discrepancies, transaction) {
    console.log(`Found ${discrepancies.length} discrepancies in transaction ${transaction.transactionId}`);

    for (const discrepancy of discrepancies) {
      try {
        // Strategy 1: Check for recent inventory adjustments
        const resolved = await this.checkRecentAdjustments();

        if (!resolved) {
          // Strategy 2: Contact vendor API for verification
          const vendorResolved = await this.contactVendorAPI(discrepancy);

          if (!vendorResolved) {
            // Strategy 3: Escalate to human
            await this.escalateToHuman(discrepancy, transaction);
          }
        }

        // Track AI action usage
        await usageTracker.trackAiAction('reconciliation', 'resolved_discrepancy');

      } catch (error) {
        console.error('Error resolving discrepancy:', error);
        await this.escalateToHuman(discrepancy, transaction);
      }
    }
  }

  // Check for recent inventory adjustments that might explain the discrepancy
  async checkRecentAdjustments() {
    try {
      // Look for inventory adjustments in the last hour
      // const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

      // This would require an inventory_adjustments collection
      // For now, assume no adjustments found
      return false;

    } catch (error) {
      console.error('Error checking adjustments:', error);
      return false;
    }
  }

  // Contact vendor API to verify transaction
  async contactVendorAPI(discrepancy) {
    try {
      const db = getFirestoreDb();
      // Find vendor for this product
      const vendorsQuery = query(collection(db, 'vendors'));
      const vendorsSnapshot = await getDocs(vendorsQuery);
      const vendors = vendorsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Find vendor that supplies this product
      const vendor = vendors.find(v => v.products && v.products.includes(discrepancy.productName));

      if (!vendor) {
        console.log(`No vendor found for product ${discrepancy.productName}`);
        return false;
      }

      // Simulate vendor API call
      // In real implementation, this would call actual vendor APIs
      const vendorResponse = await this.simulateVendorAPI(vendor, discrepancy);

      if (vendorResponse.confirmed) {
        // Vendor confirmed the transaction, adjust stock accordingly
        await this.adjustStock(discrepancy, vendorResponse.adjustment);
        console.log(`Stock adjusted for ${discrepancy.productName} based on vendor confirmation`);
        return true;
      }

      return false;

    } catch (error) {
      console.error('Error contacting vendor API:', error);
      return false;
    }
  }

  // Simulate vendor API response (replace with real API calls)
  async simulateVendorAPI(vendor, discrepancy) {
    // Mock response - in real implementation, make HTTP calls to vendor systems
    const confirmed = Math.random() > 0.3; // 70% success rate for demo

    return {
      confirmed,
      adjustment: confirmed ? discrepancy.discrepancy : 0,
      notes: confirmed ? 'Transaction verified' : 'Unable to verify'
    };
  }

  // Adjust stock based on resolution
  async adjustStock(discrepancy, adjustment) {
    try {
      const db = getFirestoreDb();
      const productRef = doc(db, 'products', discrepancy.productId);
      const newStock = discrepancy.actualStock - adjustment; // Correct the discrepancy

      await updateDoc(productRef, {
        stock: newStock,
        lastReconciled: new Date().toISOString(),
        reconciledBy: 'ai-agent'
      });

      // Log the reconciliation
      await addDoc(collection(db, 'reconciliation_log'), {
        productId: discrepancy.productId,
        productName: discrepancy.productName,
        originalStock: discrepancy.actualStock,
        adjustedStock: newStock,
        adjustment,
        transactionId: discrepancy.transactionId,
        resolvedBy: 'ai-agent',
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Error adjusting stock:', error);
    }
  }

  // Escalate unresolved discrepancies to human
  async escalateToHuman(discrepancy, transaction) {
    try {
      console.log(`Escalating discrepancy for ${discrepancy.productName} to human review`);
      const db = getFirestoreDb();

      // Create alert in database
      await addDoc(collection(db, 'alerts'), {
        type: 'stock_discrepancy',
        severity: 'high',
        productId: discrepancy.productId,
        productName: discrepancy.productName,
        discrepancy: discrepancy.discrepancy,
        discrepancyPercent: discrepancy.discrepancyPercent,
        transactionId: transaction.transactionId,
        customer: transaction.customer,
        status: 'pending',
        createdAt: new Date().toISOString(),
        aiAttempted: true
      });

      // Could also send SMS/email notification to manager
      // For now, just log it

    } catch (error) {
      console.error('Error escalating to human:', error);
    }
  }

  // Get reconciliation statistics
  async getStats() {
    // Return stats about resolved vs escalated discrepancies
    return {
      active: this.isActive,
      lastCheck: new Date().toISOString(),
      // Would need to query reconciliation_log collection for actual stats
    };
  }
}

// Singleton instance
export const reconciliationAgent = new ReconciliationAgent();
