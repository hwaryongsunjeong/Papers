'use client';


import { usePricingState } from '../hooks/usePricingState';
import { PricingPlans } from './PricingPlans';
export function Pricing() {
 const model = usePricingState();
 return (
    <PricingPlans {...model} />
  );
}

