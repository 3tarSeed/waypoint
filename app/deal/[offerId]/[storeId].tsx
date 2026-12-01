import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { DealDetailScreen } from '../../../src/screens/DealDetailScreen';

export default function DealRoute() {
  const { offerId, storeId } = useLocalSearchParams<{ offerId: string; storeId: string }>();
  return <DealDetailScreen offerId={String(offerId)} storeId={String(storeId)} />;
}
