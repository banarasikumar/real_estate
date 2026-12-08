import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';

export interface VirtualTourEmbedModalProps {
  visible: boolean;
  onClose: () => void;
  tourUrl: string;
  title?: string;
}

export const VirtualTourEmbedModal = React.memo<VirtualTourEmbedModalProps>(
  ({ visible, onClose, tourUrl, title = '3D Virtual Walkthrough' }) => {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const [loading, setLoading] = useState(true);

    if (!tourUrl) return null;

    return (
      <Modal
        visible={visible}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={onClose}
      >
        <View style={[styles.root, { backgroundColor: colors.surface }]}>
          <StatusBar barStyle="dark-content" />
          <View
            style={[
              styles.header,
              {
                paddingTop: Math.max(insets.top, 12) + 6,
                backgroundColor: colors.surface,
                borderBottomColor: colors.borderHairline,
              },
            ]}
          >
            <TouchableOpacity
              onPress={onClose}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={21} color={colors.inkPrimary} />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.inkPrimary }]} numberOfLines={1}>
                {title}
              </Text>
              <Text style={[styles.sub, { color: colors.inkSecondary }]} numberOfLines={1}>
                Interactive 3D Dollhouse &amp; VR Tour
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => Linking.openURL(tourUrl).catch(() => {})}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
              activeOpacity={0.8}
            >
              <Ionicons name="open-outline" size={18} color={colors.inkPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.webWrap}>
            <WebView<{}>
              source={{ uri: tourUrl }}
              javaScriptEnabled
              domStorageEnabled
              allowsFullscreenVideo
              onLoadEnd={() => setLoading(false)}
              style={styles.webView}
            />
            {loading && (
              <View style={[styles.loaderOverlay, { backgroundColor: colors.surface }]}>
                <ActivityIndicator size="large" color={colors.brandPrimary} />
                <Text style={[styles.loaderText, { color: colors.inkSecondary }]}>
                  Loading 3D walkthrough…
                </Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    );
  }
);

VirtualTourEmbedModal.displayName = 'VirtualTourEmbedModal';

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
  },
  sub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  webWrap: {
    flex: 1,
    position: 'relative',
  },
  webView: {
    flex: 1,
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loaderText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
