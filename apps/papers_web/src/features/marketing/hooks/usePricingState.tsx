'use client';

import { useState } from 'react';


export function usePricingState() {
  const [annual, setAnnual] = useState(false);
  
 return { annual, setAnnual };
}
export type PricingState = ReturnType<typeof usePricingState>;
