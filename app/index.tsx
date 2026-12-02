import { StyleSheet, Text, View } from 'react-native';

// Ana menü — Faz 0: yalnızca başlık. Renkler Bölüm 9.1'den (Faz 2'de src/theme'e taşınacak).
export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sudoku</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2F5BEA',
  },
  title: {
    fontFamily: 'Nunito_900Black',
    fontSize: 56,
    color: '#FFFFFF',
  },
});
