// CRM Module - Customer Relationship Management
// Customer history, vendor management, and credit tracking

import { ERPModule } from '../index';

export interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  gstNumber?: string;
  creditLimit: number;
  currentBalance: number;
  paymentTerms: string;
  isActive: boolean;
  createdDate: Date;
  lastPurchaseDate?: Date;
}

export interface Vendor {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  gstNumber?: string;
  creditLimit: number;
  currentBalance: number;
  paymentTerms: string;
  isActive: boolean;
  createdDate: Date;
  lastPurchaseDate?: Date;
}

export interface CRMTransaction {
  id: string;
  customerId?: string;
  vendorId?: string;
  type: 'sale' | 'purchase' | 'payment' | 'credit_note';
  amount: number;
  date: Date;
  reference?: string;
  status: 'pending' | 'completed' | 'cancelled';
}

export interface CreditHistory {
  customerId: string;
  transactions: CRMTransaction[];
  totalCredit: number;
  availableCredit: number;
  overdueAmount: number;
}

export class CRMModule implements ERPModule {
  name = 'crm';
  version = '1.0.0';
  enabled = true;
  dependencies = ['user-management'];
  routes = ['/crm', '/crm/customers', '/crm/vendors', '/crm/reports'];
  permissions = ['crm.view', 'crm.manage_customers', 'crm.manage_vendors'];

  async initialize(): Promise<void> {
    // Initialize CRM services
    console.log('CRM Module initialized');
  }
  
  getMenuItems() {
    return [
      {
        label: 'CRM',
        path: '/crm',
        icon: 'users',
        permissions: ['crm.view']
      }
    ];
  }

  // Core CRM methods
  async getCustomerHistory(customerId: string): Promise<Customer & {transactions: CRMTransaction[]}> {
    return {
      id: customerId,
      name: 'Customer',
      creditLimit: 0,
      currentBalance: 0,
      paymentTerms: 'Net 30',
      isActive: true,
      createdDate: new Date(),
      transactions: [],
    };
  }

  async updateCreditLimit(_customerId: string, _newLimit: number): Promise<void> {
    void _customerId;
    void _newLimit;
  }

  async getOverdueAccounts(): Promise<Customer[]> {
    return [];
  }
}

// Export singleton instance
export const crmModule = new CRMModule();