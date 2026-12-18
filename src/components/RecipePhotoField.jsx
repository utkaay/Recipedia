import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useRef, useState } from "react";
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useTheme } from "../theme/ThemeContext";
import { corners, spacing } from "../theme/tokens";

function releaseBlob(uri) {
  if (Platform.OS === "web" && uri.startsWith("blob:"))
    URL.revokeObjectURL(uri);
}

async function encodePhoto(uri) {
  try {
    for (const [size, quality] of [
      [840, 0.76],
      [640, 0.64],
      [440, 0.52],
    ]) {
      const context = ImageManipulator.manipulate(uri, {
        maxWidth: size,
        maxHeight: size,
      });
      let image;
      try {
        image = await context.renderAsync();
        const file = await image.saveAsync({
          format: SaveFormat.JPEG,
          compress: quality,
          base64: true,
        });
        releaseBlob(file.uri);
        if (file.base64 && file.base64.length <= 160 * 1024) return file.base64;
      } finally {
        if (image) image.release();
        context.release();
      }
    }
    return null;
  } finally {
    releaseBlob(uri);
  }
}

export function RecipePhotoField({ value, onChange, busy, setBusy, disabled }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [error, setError] = useState("");
  const choosing = useRef(false);

  function showPhotoOptions() {
    if (choosing.current || disabled || busy) return;
    Keyboard.dismiss();
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ["Photo Library", "Take Photo", "Choose File", "Cancel"],
          cancelButtonIndex: 3,
        },
        function (index) {
          const source = ["gallery", "camera", "files"][index];
          if (source) selectPhoto(source);
        }
      );
      return;
    }
    if (Platform.OS === "android") {
      Alert.alert(
        "Add Photo",
        "Choose an image source",
        [
          { text: "Files", onPress: selectPhoto.bind(null, "files") },
          { text: "Gallery", onPress: selectPhoto.bind(null, "gallery") },
          { text: "Camera", onPress: selectPhoto.bind(null, "camera") },
        ],
        { cancelable: true }
      );
      return;
    }
    selectPhoto("files");
  }

  async function selectPhoto(source) {
    if (choosing.current || disabled) return;
    choosing.current = true;
    setBusy(true);
    setError("");
    try {
      const options = { mediaTypes: ["images"], quality: 1 };
      let result;
      if (source === "files") {
        result = await DocumentPicker.getDocumentAsync({
          type: "image/*",
          copyToCacheDirectory: true,
          base64: false,
        });
      } else if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError(
            "Allow camera access in Settings or choose a photo from your library or files."
          );
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          ...options,
          cameraType: ImagePicker.CameraType.back,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync(options);
      }
      if (result.canceled || !result.assets.length) return;
      const photo = await encodePhoto(result.assets[0].uri);
      if (!photo) {
        setError("This photo is too large. Try a smaller one.");
        return;
      }
      onChange(photo);
    } catch {
      setError(
        "Could not open the photo. Check your permissions or try a different image."
      );
    } finally {
      choosing.current = false;
      setBusy(false);
    }
  }

  function removePhoto() {
    setError("");
    onChange(null);
  }

  return (
    <View style={styles.field}>
      <View style={styles.heading}>
        <Text style={styles.label}>
          Image <Text style={styles.optional}>(optional)</Text>
        </Text>
        {Boolean(busy) && (
          <ActivityIndicator
            accessibilityLabel="Preparing photo"
            color={colors.green}
          />
        )}
        {Boolean(value && !busy) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove photo"
            hitSlop={8}
            onPress={removePhoto}
            disabled={disabled}
          >
            <Text style={styles.remove}>Remove photo</Text>
          </Pressable>
        )}
      </View>
      {Boolean(value) && (
        <Image
          source={{ uri: "data:image/jpeg;base64," + value }}
          style={styles.preview}
          accessibilityLabel="Recipe photo preview"
          resizeMode="contain"
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add Photo"
        disabled={disabled || busy}
        onPress={showPhotoOptions}
        style={function ({ pressed }) {
          return [
            styles.button,
            (pressed || busy || disabled) && styles.dimmed,
          ];
        }}
      >
        <Ionicons name="image-outline" color={colors.green} size={20} />
        <Text style={styles.action}>Add Photo</Text>
      </Pressable>
      {Boolean(error) && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    field: { marginBottom: spacing.md, gap: spacing.sm },
    heading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
    },
    label: { color: colors.greenDark, fontSize: 15, fontWeight: "700" },
    optional: { color: colors.muted, fontSize: 13, fontWeight: "400" },
    remove: { color: colors.terracottaDark, fontSize: 14, fontWeight: "600" },
    preview: {
      width: "100%",
      height: 190,
      borderRadius: corners.md,
      backgroundColor: colors.surfaceGreen,
    },
    button: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      minHeight: 46,
      gap: 6,
      borderRadius: corners.md,
      borderColor: colors.border,
      borderWidth: 1,
      backgroundColor: colors.surface,
      paddingHorizontal: 6,
    },
    action: {
      color: colors.greenDark,
      fontSize: 14,
      fontWeight: "600",
      flexShrink: 1,
    },
    dimmed: { opacity: 0.55 },
    error: { color: colors.error, fontSize: 13 },
  });
}
