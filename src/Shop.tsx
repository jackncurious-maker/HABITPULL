import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font } from './theme';

const boxes = [
  { title: '1 Gem', description: 'contains gems', image: require('../assets/habit/gem.svg'),
    color: '#283448', background: '#101B2CF2' },
  { title: 'Common Box', description: 'contains common characters', image: require('../assets/habit/common.png'),
    color: '#696C71', background: '#1C2431F2' },
  { title: 'Silver Box', description: 'contains silver characters', image: require('../assets/habit/silver.png'),
    color: '#72BBE6', background: '#123853EC' },
  { title: 'Gold Box', description: 'contains gold characters', image: require('../assets/habit/gold.png'),
    color: '#E8C379', background: '#765023EA' },
] as const;

// Navigation preview only. No transactions or catalog data until steps 4 and 5.
export function Shop() {
  const [characters, setCharacters] = useState(false);
  return (
    <View style={styles.container}>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {(['Boxes', 'Characters'] as const).map(title => {
          const selected = characters === (title === 'Characters');
          const tint = selected ? color.gold : color.muted;
          return (
            <Pressable key={title} accessibilityRole="tab" accessibilityState={{ selected }}
              accessibilityLabel={title} onPress={() => setCharacters(title === 'Characters')} style={styles.tab}>
              <Feather name={title === 'Boxes' ? 'layers' : 'star'} size={16} color={tint} />
              <Text style={[styles.tabLabel, { color: tint }]}>{title}</Text>
            </Pressable>
          );
        })}
      </View>
      {characters ? (
        <Image style={styles.card} contentFit="contain" source={require('../assets/habit/card-back.png')}
          accessibilityLabel="Characters" />
      ) : boxes.map(item => (
        <View key={item.title} style={[styles.box, { borderColor: item.color, backgroundColor: item.background }]}>
          <View style={styles.icon}>
            <Image style={styles.image} contentFit="contain" source={item.image} />
          </View>
          <View style={styles.summary}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.text}>{item.description}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 20 },
  tabs: { backgroundColor: '#0A101CF2', borderRadius: 16, flexDirection: 'row', borderWidth: 1, borderColor: color.border },
  tab: { flex: 1, gap: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  tabLabel: { fontFamily: font.regular, fontSize: 17 },
  card: { width: '75%', aspectRatio: 1, alignSelf: 'center', marginTop: 16 },
  box: { flexDirection: 'row', alignItems: 'center', padding: 17, gap: 18, borderWidth: 1,
    marginHorizontal: 6, borderRadius: 14, minHeight: 134 },
  icon: { width: '34%', maxWidth: 118, aspectRatio: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#00000040', borderRadius: 12, borderWidth: 1, borderColor: '#FFFFFF29' },
  image: { width: '90%', height: '90%' },
  summary: { flex: 1, gap: 7 },
  title: { color: color.white, fontFamily: font.bold, fontSize: 21 },
  text: { color: '#C4CDDB', fontFamily: font.regular, fontSize: 16 },
});
