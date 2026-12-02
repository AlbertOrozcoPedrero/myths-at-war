import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { CONFIG } from './src/config';

export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>MYTHS AT WAR</Text>
      <Text style={styles.subtitle}>First to {CONFIG.winPower} POWER becomes GOD OF GODS</Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#12101a', alignItems: 'center', justifyContent: 'center', padding: 16 },
  title: { color: '#f2d16b', fontSize: 32, fontWeight: 'bold', letterSpacing: 4 },
  subtitle: { color: '#c9c3d9', fontSize: 14, marginTop: 12, textAlign: 'center' },
});
