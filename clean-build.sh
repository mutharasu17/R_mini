#!/bin/bash

echo "🧹 Complete Clean Build Script"
echo "================================"

# 1. Kill all processes
echo "1. Killing processes..."
pkill -9 -f metro || true
pkill -9 -f react-native || true
pkill -9 xcodebuild || true
killall Xcode 2>/dev/null || true

# 2. Clear watchman
echo "2. Clearing watchman..."
watchman watch-del-all

# 3. Clear Metro cache
echo "3. Clearing Metro cache..."
rm -rf $TMPDIR/metro-* 2>/dev/null || true
rm -rf $TMPDIR/haste-* 2>/dev/null || true

# 4. Clear node modules cache
echo "4. Clearing node_modules cache..."
rm -rf node_modules/.cache

# 5. Clear iOS build artifacts
echo "5. Clearing iOS build artifacts..."
rm -rf ios/build
rm -rf ios/Pods
rm -rf ios/Podfile.lock

# 6. Clear DerivedData
echo "6. Clearing DerivedData..."
rm -rf ~/Library/Developer/Xcode/DerivedData/*

# 7. Reinstall pods
echo "7. Reinstalling pods..."
cd ios && pod install && cd ..

# 8. Start Metro with reset cache
echo "8. Starting Metro with reset cache..."
npx react-native start --reset-cache

echo "✅ Clean build complete!"
echo "Now build in Xcode with Cmd+B"
