import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import {
  defaultPhotoType,
  insertProjectPhoto,
  uploadProjectPhoto,
  type ProjectDetail,
  type Stage,
} from "../../../lib/projects";

type CoverPhotoProps = {
  project: ProjectDetail;
  stage: Stage;
  disabled?: boolean;
  onBusyChange: (busy: boolean) => void;
  onError: (message: string | null) => void;
  /** Called after the cover is added so the screen can reload the Project. */
  onChanged: () => Promise<void>;
  /** Tapping a cover that's already set; the Photos section is where it changes. */
  onPressCover: () => void;
};

/**
 * The Project's cover at the top of its screen. Without one, it's a short
 * "Add cover photo" button: the photo picked becomes the cover.
 */
export function CoverPhoto({
  project,
  stage,
  disabled,
  onBusyChange,
  onError,
  onChanged,
  onPressCover,
}: CoverPhotoProps) {
  const theme = useTheme();
  const [adding, setAdding] = useState(false);

  const addCover = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: false,
      quality: 0.85,
      base64: true,
    });

    const asset = picked.canceled ? undefined : picked.assets?.[0];
    if (!asset) {
      return;
    }

    onError(null);
    setAdding(true);
    onBusyChange(true);

    const uploadResult = await uploadProjectPhoto(project.id, {
      uri: asset.uri,
      name: asset.fileName ?? "cover.jpg",
      type: asset.mimeType ?? "image/jpeg",
      base64: asset.base64 ?? undefined,
    });
    const photoResult =
      uploadResult.error || !uploadResult.data
        ? uploadResult
        : await insertProjectPhoto(project.id, {
            image_url: uploadResult.data.url,
            stage,
            photo_type: defaultPhotoType(stage),
            is_primary: true,
          });

    if (photoResult.error) {
      onError(`The cover photo didn’t upload: ${photoResult.error}`);
    }

    await onChanged();
    setAdding(false);
    onBusyChange(false);
  };

  if (project.primaryPhotoUrl) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${project.title} cover photo`}
        accessibilityHint="Goes to Photos, where the cover can be changed"
        onPress={onPressCover}
        style={({ pressed }) => [
          styles.cover,
          { backgroundColor: theme.border },
          pressed && styles.pressed,
        ]}
      >
        <Image
          source={{ uri: project.primaryPhotoUrl }}
          style={styles.image}
          contentFit="cover"
        />
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add cover photo"
      disabled={disabled || adding}
      onPress={() => {
        void addCover();
      }}
      style={({ pressed }) => [
        styles.empty,
        { backgroundColor: theme.surface, borderColor: theme.border },
        pressed && styles.pressed,
      ]}
    >
      {adding ? (
        <ActivityIndicator color={theme.textSecondary} />
      ) : (
        <>
          <SymbolView
            name={{
              ios: "photo.badge.plus",
              android: "add_photo_alternate",
              web: "add_photo_alternate",
            }}
            size={32}
            tintColor={theme.textSecondary}
          />
          <ThemedText type="small" themeColor="textSecondary">
            Add cover photo
          </ThemedText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cover: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: Spacing.two,
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  empty: {
    width: "100%",
    height: 120,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
});
