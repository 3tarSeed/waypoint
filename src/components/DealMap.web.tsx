import React from 'react';
import { Text } from 'react-native';
import type { DealRow } from '../domain/today';
import type { Centre } from '../state/nearby';
import { s as ui } from './ui';

/** The map runs on phones only; in a web browser the list shows the same deals. */
export function DealMap(_: { rows: DealRow[]; origin: Centre; miles: number; notOnMap: number; emptyText?: string }) {
  return <Text style={ui.body}>The map is available in the phone app. The list shows the same deals.</Text>;
}
