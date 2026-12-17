import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export function Marker() {
  return null;
}

export default function MapPreview({ style }) {
  return <View style={[styles.map, style]}>
    <View style={styles.roadOne} />
    <View style={styles.roadTwo} />
    <View style={styles.pin}><Text style={styles.pinText}>●</Text></View>
    <Text style={styles.label}>Map preview is available in the mobile app</Text>
  </View>;
}

const styles = StyleSheet.create({
  map: { backgroundColor: '#e6efdf', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  roadOne: { position: 'absolute', height: 10, width: '140%', backgroundColor: '#fffdf5', transform: [{ rotate: '-18deg' }] },
  roadTwo: { position: 'absolute', height: 8, width: '130%', backgroundColor: '#fffdf5', transform: [{ rotate: '28deg' }] },
  pin: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#3e754b', borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  pinText: { color: '#fff', fontSize: 14 },
  label: { position: 'absolute', bottom: 8, color: '#24352a', fontSize: 11, backgroundColor: '#ffffffd9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }
});
