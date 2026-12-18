import { useCallback, useState } from "react";

const emptyCustomerForm = {
  customer: "",
  customerPhone: "",
  notes: "",
  deliveryRequired: false,
};

export function useBillingForm() {
  const [customerForm, setCustomerForm] = useState(emptyCustomerForm);

  const updateForm = useCallback((updates) => {
    setCustomerForm((current) => ({ ...current, ...updates }));
  }, []);

  const resetForm = useCallback(() => {
    setCustomerForm(emptyCustomerForm);
  }, []);

  return {
    customerForm,
    updateForm,
    resetForm,
  };
}
