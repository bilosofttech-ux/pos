'use client';

import React from 'react';
import CustomerOrderPortal from '@/components/CustomerOrderPortal';
import ErrorBoundary from '@/components/ErrorBoundary';

export default function OrderPortalPage() {
  return (
    <ErrorBoundary onReset={() => window.location.reload()}>
      <CustomerOrderPortal />
    </ErrorBoundary>
  );
}
