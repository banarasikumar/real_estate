import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type {
  CategorizedMediaItem,
  FloorPlanRoom,
  MediaCategory,
} from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface PropertyRoomTourRailProps {
  media: CategorizedMediaItem[];
  rooms: FloorPlanRoom[];
  onPressRoom: (category: MediaCategory) => void;
  onViewAllPhotos: () => void;
}

const ROOM_CARD_WIDTH = 216;
const ROOM_CARD_GAP = 12;

export const PropertyRoomTourRail = React.memo<PropertyRoomTourRailProps>(
  ({ media, rooms, onPressRoom, onViewAllPhotos }) => {
    const { colors } = useAppTheme();

    const roomCards = useMemo(() => {
      const categories: MediaCategory[] = [
        'Living Room',
        'Master Suite',
        'Kitchen',
        'Bathroom',
        'Exterior',
        'Views',
      ];
      return categories
        .map((cat) => {
          const matchedMedia = media.find((m) => m.category === cat);
          if (!matchedMedia) return null;
          const count = media.filter((m) => m.category === cat).length;
          const matchingDim = rooms.find((r) => {
            const name = r.name.toLowerCase();
            if (cat === 'Living Room') return name.includes('living');
            if (cat === 'Master Suite') return name.includes('primary') || name.includes('suite');
            if (cat === 'Kitchen') return name.includes('kitchen');
            if (cat === 'Bathroom') return name.includes('bath');
            if (cat === 'Views') return name.includes('deck') || name.includes('terrace');
            return false;
          });
          return {
            category: cat,
            url: matchedMedia.url,
            caption: matchedMedia.caption || cat,
            count,
            dimensions: matchingDim ? `${matchingDim.size} · ${matchingDim.sqft} sq.ft.` : null,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
    }, [media, rooms]);

    return (
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.heading, { color: colors.inkPrimary }]}>Tour by space</Text>
            <Text style={[styles.subheading, { color: colors.inkSecondary }]}>
              Tap any space to inspect full-screen photos &amp; proportions
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              triggerSelectionHaptic();
              onViewAllPhotos();
            }}
            style={styles.allBtn}
          >
            <Text style={[styles.allBtnText, { color: colors.brandPrimary }]}>
              All {media.length}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.brandPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.railContent}
          snapToInterval={ROOM_CARD_WIDTH + ROOM_CARD_GAP}
          decelerationRate="fast"
        >
          {roomCards.map((card) => (
            <TouchableOpacity
              key={card.category}
              activeOpacity={0.86}
              onPress={() => {
                triggerSelectionHaptic();
                onPressRoom(card.category);
              }}
              style={[
                styles.card,
                {
                  width: ROOM_CARD_WIDTH,
                  backgroundColor: colors.surface,
                  borderColor: colors.borderHairline,
                },
              ]}
            >
              <View style={[styles.imageWrap, { backgroundColor: colors.surfaceSubtle }]}>
                <Image
                  source={{ uri: card.url }}
                  style={styles.image}
                  resizeMode="cover"
                />
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{card.count}</Text>
                </View>
              </View>
              <View style={styles.cardBody}>
                <Text style={[styles.roomTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                  {card.category}
                </Text>
                <Text
                  style={[styles.roomMeta, { color: colors.inkSecondary }]}
                  numberOfLines={1}
                >
                  {card.dimensions || card.caption}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  }
);

PropertyRoomTourRail.displayName = 'PropertyRoomTourRail';

const styles = StyleSheet.create({
  container: {
    paddingVertical: 22,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 14,
    gap: 12,
  },
  heading: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  subheading: {
    fontSize: 12.5,
    marginTop: 2,
  },
  allBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  allBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  railContent: {
    paddingHorizontal: 20,
    gap: ROOM_CARD_GAP,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  imageWrap: {
    width: '100%',
    height: 142,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  countBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(28, 25, 23, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  cardBody: {
    padding: 12,
  },
  roomTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  roomMeta: {
    fontSize: 11.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
});
